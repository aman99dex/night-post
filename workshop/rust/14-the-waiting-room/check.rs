#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU32, Ordering::SeqCst};
    use std::task::Wake;
    use std::time::Duration;

    /// Fails with a message instead of waiting forever. After one hanging test, the others get less time.
    fn within<T: Send + 'static>(seconds: u64, late: &str, work: impl FnOnce() -> T + Send + 'static) -> T {
        static HUNG: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
        let seconds = if HUNG.load(std::sync::atomic::Ordering::Relaxed) { seconds.min(2) } else { seconds };
        let (tx, rx) = std::sync::mpsc::channel();
        let worker = std::thread::spawn(move || {
            let _ = tx.send(work());
        });
        match rx.recv_timeout(Duration::from_secs(seconds)) {
            Ok(value) => value,
            Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {
                HUNG.store(true, std::sync::atomic::Ordering::Relaxed);
                panic!("{late}")
            }
            Err(_) => std::panic::resume_unwind(worker.join().unwrap_err()),
        }
    }

    /// Milliseconds of processor time that this program has used. A thread that sleeps uses none.
    fn busy_ms() -> u64 {
        #[cfg(windows)]
        {
            #[link(name = "kernel32")]
            unsafe extern "system" {
                fn GetCurrentProcess() -> isize;
                fn GetProcessTimes(process: isize, made: *mut u64, ended: *mut u64, kernel: *mut u64, user: *mut u64) -> i32;
            }
            let (mut made, mut ended, mut kernel, mut user) = (0, 0, 0, 0);
            unsafe { GetProcessTimes(GetCurrentProcess(), &mut made, &mut ended, &mut kernel, &mut user) };
            (kernel + user) / 10_000
        }
        #[cfg(unix)]
        {
            unsafe extern "C" {
                fn clock() -> std::ffi::c_long;
            }
            unsafe { clock() as u64 / 1000 }
        }
    }

    /// Plays a round of waiting: how many polls, and how many milliseconds of work. Who spins is busy in every round, so one quiet round is enough.
    fn quietest(round: impl Fn() -> (u32, u64)) -> (u32, u64) {
        let mut got = round();
        for _ in 0..3 {
            if got.0 > 5 || got.1 < 45 {
                break;
            }
            got = round();
        }
        got
    }

    /// Any future, and how often it was polled.
    struct Counted<F> {
        work: Pin<Box<F>>,
        polls: Arc<AtomicU32>,
    }
    fn counted<F: Future>(work: F) -> (Counted<F>, Arc<AtomicU32>) {
        let polls = Arc::new(AtomicU32::new(0));
        (Counted { work: Box::pin(work), polls: polls.clone() }, polls)
    }
    impl<F: Future> Future for Counted<F> {
        type Output = F::Output;
        fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<F::Output> {
            self.polls.fetch_add(1, SeqCst);
            self.work.as_mut().poll(cx)
        }
    }

    /// Lets the others go first, as many times as the number says. It rings its own bell while it is being polled.
    struct Polite(u32);
    impl Future for Polite {
        type Output = ();
        fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<()> {
            if self.0 == 0 {
                return Poll::Ready(());
            }
            self.0 -= 1;
            cx.waker().wake_by_ref();
            Poll::Pending
        }
    }

    /// A waker that counts how often it was rung.
    struct Bell(AtomicU32);
    impl Wake for Bell {
        fn wake(self: Arc<Self>) {
            self.0.fetch_add(1, SeqCst);
        }
    }
    fn bell() -> (Arc<Bell>, Waker) {
        let bell = Arc::new(Bell(AtomicU32::new(0)));
        (bell.clone(), Waker::from(bell))
    }

    #[test]
    fn a_the_letter_rings() {
        let (courier, letter) = expect_letter();
        let mut letter = pin!(letter);
        let ((first, first_waker), (second, second_waker)) = (bell(), bell());
        assert!(letter.as_mut().poll(&mut Context::from_waker(&first_waker)).is_pending(), "no letter yet, so it is Pending");
        assert!(letter.as_mut().poll(&mut Context::from_waker(&second_waker)).is_pending(), "still no letter, so it is Pending");
        assert_eq!((first.0.load(SeqCst), second.0.load(SeqCst)), (0, 0), "a bell was rung before the letter came");
        courier.deliver("mind the dog");
        assert!(second.0.load(SeqCst) >= 1, "the letter came and nobody rang the waker of the last poll. The one who waits will sleep forever");
        assert_eq!(letter.as_mut().poll(&mut Context::from_waker(&second_waker)), Poll::Ready("mind the dog".to_string()));
    }

    #[test]
    fn b_block_on_gives_the_value() {
        let got = within(4, "block_on did not come back after a long time, and there was nothing to wait for", || {
            let (courier, letter) = expect_letter();
            courier.deliver("tea at four");
            (block_on(async { 6 * 7 }), block_on(async { format!("{}, says Pim", letter.await) }))
        });
        assert_eq!(got, (42, "tea at four, says Pim".to_string()));
    }

    #[test]
    fn c_block_on_sleeps_while_it_waits() {
        let (polls, busy) = within(6, "the letter came after a moment, and block_on still sleeps after a long time. Who wakes the thread?", || quietest(|| {
            let (courier, letter) = expect_letter();
            let (work, polls) = counted(letter);
            let bringer = std::thread::spawn(move || {
                std::thread::sleep(Duration::from_millis(600));
                courier.deliver("late");
            });
            let before = busy_ms();
            let text = block_on(work);
            let busy = busy_ms() - before;
            bringer.join().unwrap();
            assert_eq!(text, "late");
            (polls.load(SeqCst), busy)
        }));
        assert!(polls <= 5, "the future was polled {polls} times for one letter. 2 are enough: once to hear Pending, and once after the bell");
        assert!(busy < 45, "block_on had nothing to do for 600 ms, and used {busy} ms of processor time. The thread should sleep until the bell rings");
    }

    #[test]
    fn d_a_bell_during_the_poll_counts() {
        within(4, "a future rang its waker while it was being polled, and block_on slept anyway", || block_on(Polite(1000)));
        within(4, "a task rang its waker while it was being polled, and the office forgot it", || {
            let mut office = Office::new();
            office.spawn(Polite(1000));
            office.run();
        });
    }

    #[test]
    fn e_tasks_wait_for_each_other() {
        let log = within(4, "three tasks bring letters to each other, and the office is not done after a long time", || {
            let log = Arc::new(Mutex::new(vec![]));
            let ((to_nell, nell), (to_pim, pim)) = (expect_letter(), expect_letter());
            let mut office = Office::new();
            let book = log.clone();
            office.spawn(async move {
                let text = nell.await;
                book.lock().unwrap().push(format!("Nell: {text}"));
            });
            let book = log.clone();
            office.spawn(async move {
                let text = pim.await;
                book.lock().unwrap().push(format!("Pim: {text}"));
                to_nell.deliver("the bridge is open");
            });
            let book = log.clone();
            office.spawn(async move {
                book.lock().unwrap().push("Joss: on my way".to_string());
                to_pim.deliver("the clock is slow");
            });
            office.run();
            let log = log.lock().unwrap().clone();
            log
        });
        assert_eq!(log, ["Joss: on my way", "Pim: the clock is slow", "Nell: the bridge is open"]);
    }

    #[test]
    fn f_only_the_task_with_the_bell_is_polled() {
        let polls = within(4, "the office is not done after a long time", || {
            let (courier, letter) = expect_letter();
            let (sleeper, polls) = counted(async move { assert_eq!(letter.await, "wake up") });
            let mut office = Office::new();
            office.spawn(sleeper);
            office.spawn(async move {
                Polite(500).await;
                courier.deliver("wake up");
            });
            office.run();
            polls.load(SeqCst)
        });
        assert!(polls <= 3, "one task slept while another was busy, and the sleeper was polled {polls} times. 2 are enough. A waker should say which task it belongs to");
    }

    #[test]
    fn g_the_office_sleeps_too() {
        let (polls, busy) = within(6, "the letter came from another thread, and the office still sleeps after a long time", || quietest(|| {
            let (courier, letter) = expect_letter();
            let (work, polls) = counted(async move { drop(letter.await) });
            let mut office = Office::new();
            office.spawn(work);
            let bringer = std::thread::spawn(move || {
                std::thread::sleep(Duration::from_millis(600));
                courier.deliver("late");
            });
            let before = busy_ms();
            office.run();
            let busy = busy_ms() - before;
            bringer.join().unwrap();
            (polls.load(SeqCst), busy)
        }));
        assert!(polls <= 5, "the only task was polled {polls} times for one letter. 2 are enough");
        assert!(busy < 45, "the office had nothing to do for 600 ms, and used {busy} ms of processor time. It should sleep until a bell rings");
    }

    #[test]
    fn h_a_bell_after_the_end_does_no_harm() {
        within(4, "somebody rang the bell of a task that was already done, and the office got stuck", || {
            let kept = Arc::new(Mutex::new(None));
            let (keep, mut office) = (kept.clone(), Office::new());
            office.spawn(std::future::poll_fn(move |cx| {
                *keep.lock().unwrap() = Some(cx.waker().clone());
                Poll::Ready(())
            }));
            office.run();
            let waker: Waker = kept.lock().unwrap().take().expect("the task never ran");
            waker.wake_by_ref();
            office.spawn(Polite(3));
            waker.wake();
            office.run();
        });
    }
}

#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;
    use std::sync::atomic::{AtomicU32, Ordering::SeqCst};
    use std::sync::{Arc, Condvar, Mutex};
    use std::time::{Duration, Instant};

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

    #[test]
    fn a_the_crew_stays() {
        let (threads, most) = within(6, "60 small jobs are not done after a long time", || {
            let (inside, most) = (Arc::new(AtomicU32::new(0)), Arc::new(AtomicU32::new(0)));
            let pool = Pool::new(4);
            let answers: Vec<_> = (0..60)
                .map(|_| {
                    let (inside, most) = (inside.clone(), most.clone());
                    pool.ask(move || {
                        most.fetch_max(inside.fetch_add(1, SeqCst) + 1, SeqCst);
                        std::thread::sleep(Duration::from_millis(2));
                        inside.fetch_sub(1, SeqCst);
                        std::thread::current().id()
                    })
                })
                .collect();
            let threads: HashSet<_> = answers.into_iter().map(|a| a.recv().expect("a job gave no answer")).collect();
            (threads.len(), most.load(SeqCst))
        });
        assert!(threads <= 4, "60 jobs ran on {threads} different threads, and the pool has 4 workers");
        assert!(most <= 4, "{most} jobs ran at the same time, and the pool has 4 workers");
    }

    #[test]
    fn b_the_crew_works_at_the_same_time() {
        // Three jobs that wait for each other. One worker at a time can never finish them.
        let met = within(8, "three jobs that wait for each other are not done after a long time", || {
            let pool = Pool::new(3);
            let table = Arc::new((Mutex::new(0), Condvar::new()));
            let answers: Vec<_> = (0..3)
                .map(|_| {
                    let table = table.clone();
                    pool.ask(move || {
                        let (count, bell) = &*table;
                        let mut here = count.lock().unwrap();
                        *here += 1;
                        bell.notify_all();
                        !bell.wait_timeout_while(here, Duration::from_secs(2), |here| *here < 3).unwrap().1.timed_out()
                    })
                })
                .collect();
            answers.into_iter().all(|a| a.recv().expect("a job gave no answer"))
        });
        assert!(met, "3 workers, and 3 jobs that wait for each other never met. Does a worker keep the lock of the queue while it does its job?");
    }

    #[test]
    fn c_a_panic_does_not_take_the_worker() {
        let (failed, answer) = within(6, "after 4 jobs panicked, a pool of 2 workers gives no answer any more. Are the workers still alive?", || {
            let pool = Pool::new(2);
            let failed = (0..4).map(|n| pool.ask(move || if n < 9 { panic!("the lamp fell over (this one is part of the check)") })).collect::<Vec<_>>();
            let failed = failed.into_iter().filter(|a| a.recv().is_err()).count();
            (failed, pool.ask(|| 6 * 7).recv())
        });
        assert_eq!(failed, 4, "jobs that panicked and gave an Err");
        assert_eq!(answer, Ok(42), "a normal job after the panics");
    }

    #[test]
    fn d_drop_finishes_the_queue() {
        let (done, order) = within(8, "dropping the pool takes far too long. Do the workers know that the night is over?", || {
            let done = Arc::new(Mutex::new(vec![]));
            let pool = Pool::new(1);
            for n in 0..20 {
                let done = done.clone();
                pool.run(move || {
                    std::thread::sleep(Duration::from_millis(3));
                    done.lock().unwrap().push(n);
                });
            }
            drop(pool);
            let done = done.lock().unwrap();
            (done.len(), done.is_sorted())
        });
        assert_eq!(done, 20, "jobs that were done when drop came back. The queue held 20");
        assert!(order, "one worker should do the jobs in the order in which they came");
    }

    #[test]
    fn e_run_does_not_wait() {
        let took = within(8, "the pool is not done after a long time", || {
            let pool = Pool::new(1);
            let start = Instant::now();
            for _ in 0..4 {
                pool.run(|| std::thread::sleep(Duration::from_millis(400)));
            }
            start.elapsed()
        });
        assert!(took < Duration::from_millis(1000), "run should only put the job in the queue, but 4 calls took {took:?}");
    }

    #[test]
    fn f_an_idle_crew_sleeps() {
        let busy = within(8, "the pool is not done after a long time", || {
            let pool = Pool::new(3);
            pool.ask(|| ()).recv().expect("a job gave no answer");
            // A crew that spins is busy in every one of these windows. One quiet window is enough.
            let window = |_| {
                let before = busy_ms();
                std::thread::sleep(Duration::from_millis(600));
                busy_ms() - before
            };
            (0..4).map(window).find(|busy| *busy < 45).unwrap_or_else(|| window(4))
        });
        assert!(busy < 45, "3 workers had nothing to do for 600 ms, and used {busy} ms of processor time. They should sleep until a job comes");
    }
}

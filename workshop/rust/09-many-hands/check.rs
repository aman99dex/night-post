#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering::SeqCst};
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

    #[test]
    fn a_one_clerk() {
        let till = Till::new(10);
        till.change(|coins| coins + 5);
        assert_eq!(till.coins(), 15);
    }

    #[test]
    fn b_no_change_gets_lost() {
        let coins = within(10, "the clerks still wait for the till after a long time", || {
            let till = std::sync::Arc::new(Till::new(0));
            let clerks: Vec<_> = (0..8)
                .map(|_| {
                    let till = std::sync::Arc::clone(&till);
                    std::thread::spawn(move || {
                        for _ in 0..5 {
                            till.change(|coins| {
                                std::thread::sleep(Duration::from_millis(2)); // counting takes a moment
                                coins + 1
                            });
                        }
                    })
                })
                .collect();
            clerks.into_iter().for_each(|clerk| clerk.join().unwrap());
            till.coins()
        });
        assert_eq!(coins, 40, "8 clerks put in 5 coins each. Two of them read the same number, and one coin was forgotten");
    }

    #[test]
    fn b_every_change_sees_the_one_before() {
        let coins = within(10, "the clerks still wait for the till after a long time", || {
            let till = std::sync::Arc::new(Till::new(1));
            let clerks: Vec<_> = (0..8)
                .map(|_| {
                    let till = std::sync::Arc::clone(&till);
                    std::thread::spawn(move || {
                        till.change(|coins| {
                            std::thread::sleep(Duration::from_millis(10));
                            coins.wrapping_mul(2)
                        })
                    })
                })
                .collect();
            clerks.into_iter().for_each(|clerk| clerk.join().unwrap());
            till.coins()
        });
        assert_eq!(coins, 256, "8 clerks each doubled what was in the till, and it began with 1 coin. `work` must get the number that the clerk before left there");
    }

    #[test]
    fn c_the_sum_is_right() {
        let (few, many, none) = within(10, "weigh_all is not ready after a long time", || {
            (weigh_all(vec![1, 2, 3, 4], 1, |g| g * 10), weigh_all(vec![1, 2, 3], 8, |g| g), weigh_all(vec![], 2, |g| g))
        });
        assert_eq!((few, many, none), (100, 6, 0));
    }

    #[test]
    fn d_the_hands_work_at_the_same_time() {
        static INSIDE: AtomicUsize = AtomicUsize::new(0);
        static TOGETHER: AtomicBool = AtomicBool::new(false);
        static ALONE: AtomicBool = AtomicBool::new(false);
        // Whoever weighs waits a moment for a second hand. If nobody comes, nobody ever will.
        let weigh = |grams| {
            if INSIDE.fetch_add(1, SeqCst) + 1 >= 2 {
                TOGETHER.store(true, SeqCst);
            }
            let start = Instant::now();
            while !TOGETHER.load(SeqCst) && !ALONE.load(SeqCst) {
                std::thread::sleep(Duration::from_millis(1));
                if start.elapsed() > Duration::from_secs(3) {
                    ALONE.store(true, SeqCst);
                }
            }
            INSIDE.fetch_sub(1, SeqCst);
            grams
        };
        let sum = within(12, "weigh_all is not ready after a long time", move || weigh_all(vec![1; 8], 4, weigh));
        assert_eq!(sum, 8);
        assert!(TOGETHER.load(SeqCst), "4 hands, 8 sacks, and only one hand was weighing at any moment. Which guard is still alive while `weigh` runs?");
    }
}

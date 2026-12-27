#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Arc;
    use std::sync::atomic::{AtomicU32, Ordering::SeqCst};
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

    const RUNNING: u32 = 0;
    const ENDED: u32 = 1;
    const PANICKED: u32 = 2;

    /// Letters 1, 2, 3, ... up to `last`. It remembers how many were taken, and how its thread ended.
    struct Source {
        last: u32,
        taken: Arc<AtomicU32>,
        end: Arc<AtomicU32>,
    }
    impl Iterator for Source {
        type Item = u32;
        fn next(&mut self) -> Option<u32> {
            let n = self.taken.load(SeqCst) + 1;
            (n <= self.last).then(|| {
                self.taken.store(n, SeqCst);
                n
            })
        }
    }
    impl Drop for Source {
        fn drop(&mut self) {
            std::thread::sleep(Duration::from_millis(100)); // putting things away takes a moment, so nobody is ready in time by luck
            self.end.store(if std::thread::panicking() { PANICKED } else { ENDED }, SeqCst);
        }
    }
    fn source(last: u32) -> (Source, Arc<AtomicU32>, Arc<AtomicU32>) {
        let (taken, end) = (Arc::new(AtomicU32::new(0)), Arc::new(AtomicU32::new(RUNNING)));
        (Source { last, taken: taken.clone(), end: end.clone() }, taken, end)
    }

    #[test]
    fn a_gather() {
        let got = within(4, "gather still waits for letters after a long time. The clerks are long gone. Who still holds a sender?", || {
            let clerk = |words: &[&str]| words.iter().map(|w| w.to_string()).collect::<Vec<_>>();
            (gather(vec![clerk(&["fenn", "ash"]), clerk(&[]), clerk(&["reed", "bell"])]), gather(vec![]))
        });
        assert_eq!(got.0, ["ash", "bell", "fenn", "reed"]);
        assert!(got.1.is_empty(), "no clerks, no letters");
    }

    #[test]
    fn b_all_letters_in_order() {
        let (letters, _, end) = source(50);
        let got = within(4, "belt still runs after a long time, and the source had only 50 letters", move || {
            let mut got = vec![];
            belt(letters, 3, |letter| {
                got.push(letter);
                true
            });
            got
        });
        assert_eq!(got, (1..=50).collect::<Vec<_>>());
        assert_ne!(end.load(SeqCst), PANICKED, "the thread of the source panicked");
    }

    #[test]
    fn c_the_tube_has_a_limit() {
        for waiting in [0u32, 2, 5] {
            let (letters, taken, _) = source(5_000);
            let most = within(6, "belt still runs after a long time", move || {
                let mut most = 0;
                belt(letters, waiting as usize, |letter| {
                    if letter <= 3 {
                        std::thread::sleep(Duration::from_millis(60)); // slow hands: now the source can run ahead
                    }
                    most = most.max(taken.load(SeqCst) - letter);
                    true
                });
                most
            });
            // One letter may be in the hand of the sender, on top of those in the tube.
            assert!(most <= waiting + 1, "at most {waiting} letters may wait in the tube, but the source was {most} letters ahead of the packer");
        }
    }

    #[test]
    fn d_stops_early() {
        let (letters, _, end) = source(u32::MAX);
        let end_seen = end.clone();
        let (got, end) = within(4, "handle said stop, and belt still did not come back after a long time. Does the thread wait at a full tube, with nobody taking letters?", move || {
            let mut got = vec![];
            belt(letters, 2, |letter| {
                got.push(letter);
                letter < 5
            });
            (got, end_seen.load(SeqCst))
        });
        assert_eq!(got, [1, 2, 3, 4, 5]);
        assert_ne!(end, RUNNING, "belt came back, and its thread still runs. Keep what thread::spawn gives you, and join it");
        assert_ne!(end, PANICKED, "the thread panicked when nobody took its letter. A closed tube is a normal end, not an accident");
    }
}

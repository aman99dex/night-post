#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;
    use std::marker::PhantomData;
    use std::rc::Rc;
    use std::sync::{Arc, Barrier, Mutex, MutexGuard, mpsc};

    /// Compiles only for types that many threads may share.
    fn may_cross<T: Send + Sync + 'static>(value: T) -> Arc<T> {
        Arc::new(value)
    }

    /// Without this, the threads below would break memory for real.
    fn no_promises() {
        let unsafe_line = include_str!("task.rs").lines().any(|line| line.split("//").next().unwrap().contains("unsafe"));
        assert!(!unsafe_line, "there is an `unsafe` in the file. It tells the compiler to believe you. It does not make the board safe. Use fields that are made for sharing.");
    }

    #[test]
    fn a_one_clerk() {
        no_promises();
        let board = Board::new("Hall");
        assert_eq!(board.office(), "Hall");
        assert_eq!((board.visit(), board.visit(), board.visit()), (1, 2, 3));
        board.pin("mind the dog");
        board.pin("tea at four");
        assert_eq!(board.notes(), ["mind the dog", "tea at four"]);
    }

    #[test]
    fn b_every_clerk_at_once() {
        no_promises();
        const EACH: u32 = 50_000;
        let board = may_cross(Board::new("Hall"));
        let start = Arc::new(Barrier::new(8));
        let clerks: Vec<_> = (0..8)
            .map(|n| {
                let (board, start) = (Arc::clone(&board), Arc::clone(&start));
                std::thread::spawn(move || {
                    start.wait();
                    for _ in 0..20 {
                        board.pin(&format!("clerk {n} was here"));
                    }
                    (0..EACH).map(|_| u64::from(board.visit())).sum::<u64>()
                })
            })
            .collect();
        let sum: u64 = clerks.into_iter().map(|clerk| clerk.join().expect("a clerk panicked")).sum();
        let all = u64::from(8 * EACH);
        assert_eq!(board.notes().len(), 160, "8 clerks pinned 20 notes each");
        assert_eq!(u64::from(board.visit()), all + 1, "8 clerks came {EACH} times each, and then one more visitor. Visits got lost between reading the number and writing it");
        assert_eq!(sum, all * (all + 1) / 2, "two visitors got the same number. Counting and reading the number must be one step");
    }

    struct Probe<T>(PhantomData<T>);
    trait Otherwise {
        fn send(&self) -> bool {
            false
        }
        fn sync(&self) -> bool {
            false
        }
    }
    impl<T> Otherwise for Probe<T> {}
    // A method written on the type itself wins over one from a trait, but only when its bound is met.
    impl<T: Send> Probe<T> {
        fn send(&self) -> bool {
            true
        }
    }
    impl<T: Sync> Probe<T> {
        fn sync(&self) -> bool {
            true
        }
    }
    macro_rules! truth {
        ($($t:ty: $why:expr;)*) => { [$((Probe::<$t>(PhantomData).send(), Probe::<$t>(PhantomData).sync(), $why)),*] };
    }

    #[test]
    fn c_the_table() {
        let truth = truth! {
            Rc<u32>: "two clones in two threads change one plain counter";
            Cell<u32>: "one thread alone may have it, but two threads may not look at the same one";
            Mutex<Cell<u32>>: "the lock lets in one thread at a time, so the value inside only has to be able to move";
            Arc<Cell<u32>>: "Arc protects its counter, not what is inside";
            Arc<Mutex<Rc<u32>>>: "a lock protects this Rc, but not its clones outside of the lock";
            MutexGuard<'static, u32>: "on some systems a lock must be opened by the thread that closed it";
            mpsc::Receiver<u32>: "single consumer: it may move to another thread, but only one at a time may receive";
            &'static Cell<u32>: "sending a & to another thread means that two threads look at one value";
        };
        let mut wrong = String::new();
        for ((name, send, sync), (is_send, is_sync, why)) in TABLE.into_iter().zip(truth) {
            let mut parts = vec![];
            if send != is_send {
                parts.push("Send");
            }
            if sync != is_sync {
                parts.push("Sync");
            }
            if !parts.is_empty() {
                wrong += &format!("\n  {name}: look again at {}. Think of this: {why}.", parts.join(" and "));
            }
        }
        assert!(wrong.is_empty(), "the table is not right yet:{wrong}");
    }
}

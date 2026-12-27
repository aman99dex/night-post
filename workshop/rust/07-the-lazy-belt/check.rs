#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;

    /// An endless belt: 1, 2, 3, ... It counts what was taken, and complains when somebody takes far too much.
    fn endless(taken: &Cell<u32>) -> impl Iterator<Item = u32> + '_ {
        std::iter::from_fn(|| {
            taken.set(taken.get() + 1);
            assert!(taken.get() <= 1000, "1000 letters were taken from the belt, and it still goes on. The belt has no end, so never wait for all of it.");
            Some(taken.get())
        })
    }

    #[test]
    fn a_stamps_every_letter() {
        let mut letters: Vec<Letter> = (1..=3).map(|n| Letter { grams: n * 10, stamped: false }).collect();
        stamp_all(&mut letters);
        let stamped = letters.iter().filter(|l| l.stamped).count();
        assert_eq!(stamped, 3, "letters with a stamp. A map that nobody asks for its items does nothing");
    }

    #[test]
    fn b_the_first_heavy_letter() {
        assert_eq!(first_heavy([5, 80, 20, 90].into_iter(), 50), Some(80));
        assert_eq!(first_heavy([5, 50].into_iter(), 50), None, "50 is not above 50");
        let taken = Cell::new(0);
        assert_eq!(first_heavy(endless(&taken), 6), Some(7));
        assert_eq!(taken.get(), 7, "letters taken from the belt to find number 7");
    }

    #[test]
    fn c_bundles_of_a_short_belt() {
        let got: Vec<Vec<u32>> = bundles(1..=7, 3).take(10).collect();
        assert_eq!(got, [vec![1, 2, 3], vec![4, 5, 6], vec![7]], "7 letters in bundles of 3");
        let got: Vec<Vec<u32>> = bundles(1..=4, 2).take(10).collect();
        assert_eq!(got, [vec![1, 2], vec![3, 4]], "4 letters in bundles of 2, and no empty bundle at the end");
        assert_eq!(bundles(0..0, 2).next(), None, "an empty belt gives no bundle");
    }

    #[test]
    fn d_bundles_of_an_endless_belt() {
        let taken = Cell::new(0);
        let mut belt = bundles(endless(&taken), 4);
        assert_eq!(taken.get(), 0, "nobody has asked for a bundle, so no letter should be taken yet");
        assert_eq!(belt.next(), Some(vec![1, 2, 3, 4]));
        assert_eq!(taken.get(), 4, "letters taken for one bundle of 4");
        assert_eq!(belt.nth(1), Some(vec![9, 10, 11, 12]));
        assert_eq!(taken.get(), 12, "letters taken for three bundles of 4");
    }

    #[test]
    fn e_bundles_of_anything() {
        let words = ["mind", "the", "dog"].map(String::from);
        let got: Vec<String> = bundles(words.iter(), 2).map(|b| format!("{b:?}")).take(10).collect();
        assert_eq!(got, [r#"["mind", "the"]"#, r#"["dog"]"#]);
    }
}

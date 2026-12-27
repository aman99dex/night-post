#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;
    use std::hash::Hasher;
    use std::rc::Rc;
    use std::time::{Duration, Instant};

    thread_local!(static LOOKS: Cell<u64> = const { Cell::new(0) });

    /// A key that counts how often it is compared with another one.
    #[derive(Clone, Debug)]
    struct Label(u64);
    impl PartialEq for Label {
        fn eq(&self, other: &Label) -> bool {
            LOOKS.set(LOOKS.get() + 1);
            self.0 == other.0
        }
    }
    impl Eq for Label {}
    impl Hash for Label {
        fn hash<H: Hasher>(&self, state: &mut H) {
            self.0.hash(state);
        }
    }

    /// Numbers that look random and are the same every time.
    fn numbers() -> impl FnMut(u64) -> u64 {
        let mut seed = 7u64;
        move |below| {
            seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
            (seed >> 33) % below
        }
    }

    #[test]
    fn a_the_rules() {
        let mut shelf = Shelf::new(2);
        assert_eq!(shelf.put("ash", 1), None);
        assert_eq!(shelf.put("bell", 2), None);
        assert_eq!(shelf.get(&"ash"), Some(&1));
        assert_eq!(shelf.put("fenn", 3), Some(("bell", 2)), "ash was used after bell, so bell leaves");
        assert_eq!(shelf.get(&"bell"), None, "bell has left the shelf");
        assert_eq!(shelf.put("ash", 10), None, "ash is on the shelf already, so nobody leaves");
        assert_eq!(shelf.put("reed", 4), Some(("fenn", 3)), "ash got a new value after fenn came, so fenn leaves");
        assert_eq!(shelf.get(&"ash"), Some(&10));
        assert_eq!(shelf.len(), 2);
    }

    #[test]
    fn b_room_for_one() {
        let mut shelf = Shelf::new(1);
        assert_eq!(shelf.put(1, "a"), None);
        assert_eq!(shelf.put(1, "b"), None);
        assert_eq!(shelf.put(2, "c"), Some((1, "b")));
        assert_eq!(shelf.get(&1), None, "1 has left the shelf");
        assert_eq!(shelf.get(&2), Some(&"c"));
    }

    #[test]
    fn c_a_long_busy_day() {
        for room in [1usize, 2, 3, 7] {
            let (mut shelf, mut truth, mut number) = (Shelf::new(room), Vec::<(u64, u64)>::new(), numbers());
            for step in 0..4000 {
                let key = number(room as u64 * 2 + 1);
                let at = truth.iter().position(|(k, _)| *k == key);
                if number(2) == 0 {
                    let want = at.map(|at| truth.remove(at));
                    truth.extend(want);
                    assert_eq!(shelf.get(&key).copied(), want.map(|(_, v)| v), "get({key}) in step {step}, room for {room}");
                } else {
                    let want = match at {
                        Some(at) => { truth.remove(at); None }
                        None => (truth.len() == room).then(|| truth.remove(0)),
                    };
                    truth.push((key, step));
                    assert_eq!(shelf.put(key, step), want, "what leaves after put({key}, {step}), room for {room}");
                }
                assert_eq!(shelf.len(), truth.len(), "the number of items in step {step}, room for {room}");
            }
        }
    }

    #[test]
    fn d_what_leaves_is_gone() {
        let value = Rc::new(()); // cannot be copied without counting
        let mut shelf = Shelf::new(3);
        for key in 0..10 {
            shelf.put(key, Rc::clone(&value));
        }
        shelf.put(9, Rc::clone(&value));
        assert_eq!(Rc::strong_count(&value) - 1, 3, "values that are still in memory, with room for 3");
    }

    #[test]
    fn e_no_reading_of_long_lists() {
        let mut shelf = Shelf::new(1000);
        for key in 0..1000 {
            shelf.put(Label(key), key);
        }
        LOOKS.set(0);
        for key in 0..1000 {
            assert_eq!(shelf.get(&Label(key * 7 % 1000)), Some(&(key * 7 % 1000)));
        }
        let looks = LOOKS.get() / 1000;
        assert!(looks <= 20, "with 1000 items on the shelf, one get compares about {looks} keys. A hash map needs one or two");
    }

    #[test]
    fn f_a_large_shelf() {
        const ROOM: u64 = 50_000;
        let (mut shelf, start, limit) = (Shelf::new(ROOM as usize), Instant::now(), Duration::from_secs(6));
        for step in 0..ROOM * 4 {
            shelf.put(step, step);
            shelf.get(&(step / 2));
            assert!(start.elapsed() < limit, "a shelf for {ROOM} items had time for only {step} puts in {limit:?}. It should do {} in much less than that. Which step looks at every item?", ROOM * 4);
        }
        assert_eq!(shelf.len(), ROOM as usize);
    }
}

#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;
    use std::marker::PhantomData;
    use std::panic::{AssertUnwindSafe, catch_unwind};
    use std::process::{Child, Command, Stdio};
    use std::rc::Rc;

    /// Writes its number into a list when it is dropped. The first drop of a glass one panics.
    struct Cup<'l> {
        number: u32,
        glass: bool,
        dropped: &'l RefCell<Vec<u32>>,
    }
    impl Drop for Cup<'_> {
        fn drop(&mut self) {
            let first = !self.dropped.borrow().contains(&self.number);
            self.dropped.borrow_mut().push(self.number);
            if self.glass && first && !std::thread::panicking() {
                panic!("a glass cup broke while it was dropped (this is part of the check)");
            }
        }
    }
    fn shelf_of_cups(dropped: &RefCell<Vec<u32>>, glass: Option<u32>) -> Shelf<Cup<'_>> {
        let mut shelf = Shelf::new(5);
        for number in 0..3 {
            assert!(shelf.push(Cup { number, glass: glass == Some(number), dropped }).is_ok(), "there was room for this one");
        }
        shelf
    }

    #[test]
    fn a_normal_use() {
        let mut shelf = Shelf::new(2);
        assert_eq!(shelf.push("ash".to_string()), Ok(()));
        assert_eq!(shelf.push("bell".to_string()), Ok(()));
        assert_eq!(shelf.push("fenn".to_string()), Err("fenn".to_string()), "a full shelf gives the item back");
        shelf.get_mut(0).expect("place 0 holds ash").push('!');
        assert_eq!(shelf.get(0).map(String::as_str), Some("ash!"));
        assert_eq!((shelf.pop().as_deref(), shelf.len()), (Some("bell"), 1));
        shelf.clear();
        assert_eq!((shelf.pop(), shelf.len()), (None, 0));
        let mut nothing = Shelf::new(0);
        assert_eq!(nothing.push(1u8), Err(1), "a shelf without places is always full");
    }

    #[test]
    fn b_get_reads_only_places_that_hold_something() {
        let mut shelf = Shelf::new(4);
        for number in [10u32, 20, 30] {
            shelf.push(number).unwrap();
        }
        assert_eq!(shelf.pop(), Some(30));
        assert_eq!(shelf.get(1), Some(&20));
        assert_eq!(shelf.get(2), None, "the shelf holds 2 items, in places 0 and 1. get(2) reads a place that is empty");
        assert_eq!(shelf.get_mut(2), None);
        assert_eq!(shelf.get(400), None);
    }

    #[test]
    fn c_a_shelf_drops_what_it_holds() {
        let dropped = RefCell::new(vec![]);
        let mut shelf = shelf_of_cups(&dropped, None);
        drop(shelf.pop());
        assert_eq!(*dropped.borrow(), [2], "only the cup that was taken out is gone");
        drop(shelf);
        let mut all = dropped.take();
        all.sort();
        assert_eq!(all, [0, 1, 2], "numbers of the cups that were dropped, in the end each of the three once. The shelf went away with cups 0 and 1 on it");
    }

    #[test]
    fn d_clear_survives_a_panic() {
        let dropped = RefCell::new(vec![]);
        let mut shelf = shelf_of_cups(&dropped, Some(1));
        let broke = catch_unwind(AssertUnwindSafe(|| shelf.clear())).is_err();
        assert!(broke, "cup 1 panics when it is dropped, and clear should let that panic through");
        let left = shelf.len() as u32; // cups 0..left, if the shelf tells the truth
        if let Some(gone) = (0..left).find(|n| dropped.borrow().contains(n)) {
            std::mem::forget(shelf); // dropping it now would drop cups twice
            panic!("a drop panicked in the middle of clear. The shelf still counts {left}, but cup {gone} among them is dropped already. The next use would drop it again. When should clear change `used`?");
        }
        drop(shelf);
        let all = dropped.take();
        assert!((0..3).all(|n| all.iter().filter(|d| **d == n).count() <= 1), "a cup was dropped twice: {all:?}");
    }

    struct Probe<T>(PhantomData<T>);
    trait Otherwise {
        fn is_send(&self) -> bool {
            false
        }
    }
    impl<T> Otherwise for Probe<T> {}
    // A method written on the type itself wins over one from a trait, but only when its bound is met.
    impl<T: Send> Probe<T> {
        fn is_send(&self) -> bool {
            true
        }
    }

    #[test]
    fn e_a_shelf_is_as_send_as_its_items() {
        assert!(Probe::<Shelf<String>>(PhantomData).is_send(), "a shelf of texts should still be allowed to move to another thread");
        assert!(!Probe::<Shelf<Rc<u32>>>(PhantomData).is_send(), "a shelf of Rc may move to another thread. Then two threads change one plain counter. For which T is the promise true?");
    }

    /// Compiles a small program that uses the shelf. Wait for it with `verdict`.
    fn compile(name: &str, body: &str) -> Child {
        let file = format!("{name}.rs");
        std::fs::write(&file, format!("#![allow(warnings)]\ninclude!(\"task.rs\");\nfn main() {{\n{body}\n}}\n")).unwrap();
        Command::new("rustc")
            .args(["--edition", "2024", "--emit=metadata", "-o", &format!("{name}.rmeta"), &file])
            .stderr(Stdio::piped())
            .spawn()
            .expect("this test needs rustc in the path")
    }

    /// What the compiler says, or None when it is happy.
    fn verdict(compiler: Child) -> Option<String> {
        let out = compiler.wait_with_output().unwrap();
        (!out.status.success()).then(|| String::from_utf8_lossy(&out.stderr).into_owned())
    }

    #[test]
    fn f_wrong_use_must_not_compile() {
        let start = "let mut shelf = Shelf::new(2); let _ = shelf.push(String::from(\"ash\"));";
        let good = compile("good", &format!("{start} let seen = shelf.get(0).unwrap(); println!(\"{{seen}}\"); shelf.get_mut(0).unwrap().push('x'); shelf.clear();"));
        let borrow_error = |said: &str| ["E0499", "E0502", "E0505", "E0506", "E0597"].iter().any(|code| said.contains(code));
        let bad = [
            ("stale", "let seen = shelf.get(0).unwrap(); shelf.clear(); println!(\"{seen}\");", "This program compiles, and it prints a text that was already dropped. What `get` gives must borrow from the shelf."),
            ("outlives", "let seen = shelf.get(0).unwrap(); drop(shelf); println!(\"{seen}\");", "This program compiles, and it reads a shelf that is gone. What `get` gives must borrow from the shelf."),
            ("twice", "let one = shelf.get_mut(0).unwrap(); let two = shelf.get_mut(0).unwrap(); one.clear(); two.push('x');", "This program compiles, and it holds two `&mut` to one item at the same time. How must `get_mut` borrow the shelf?"),
            ("peek", "let seen = shelf.get(0).unwrap(); shelf.get_mut(0).unwrap().clear(); println!(\"{seen}\");", "This program compiles, and it changes an item while somebody looks at it. How must `get_mut` borrow the shelf?"),
        ]
        .map(|(name, body, why)| (compile(name, &format!("{start} {body}")), body, why));
        if let Some(said) = verdict(good) {
            panic!("this normal use of the shelf should compile:\n{said}");
        }
        for (compiler, body, why) in bad {
            match verdict(compiler) {
                None => panic!("{why}\n    {body}"),
                Some(said) => assert!(borrow_error(&said), "this program should be stopped by the borrow checker, but the compiler says something else:\n    {body}\n{said}"),
            }
        }
    }
}

The compiler solves the first job for you: read its help line about `Box`. Then the check runs and shows the other two.
---
In the tree, the parent owns the child and the child owns the parent. Both counts stay at one or more forever. The way up should be a `Weak<Hut>` from `std::rc`. An empty one is made with `Weak::new()`. For the board: how long does the result of `board.borrow()` live in an `if let`?
---
`parent: RefCell<Weak<Hut>>`. In `path`, `self.parent.borrow().upgrade()` gives an `Option<Rc<Hut>>`. In `repeat_first`, first make your own copy with `let first = board.borrow().first().cloned();`. The borrow ends at the semicolon, and after that you may change the board.

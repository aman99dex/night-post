// Weak in both directions, and a board that gives up in silence.
use std::cell::RefCell;
use std::rc::{Rc, Weak};

enum Parcel {
    Letter { grams: u32 },
    Wrapped { paper: u32, inside: Box<Parcel> },
}

// The weight with all the paper around it.
fn grams(parcel: &Parcel) -> u32 {
    match parcel {
        Parcel::Letter { grams } => *grams,
        Parcel::Wrapped { paper, inside } => paper + grams(inside),
    }
}

struct Hut {
    name: String,
    parent: RefCell<Weak<Hut>>,
    children: RefCell<Vec<Weak<Hut>>>,
}

impl Hut {
    fn new(name: &str) -> Rc<Hut> {
        Rc::new(Hut { name: name.to_string(), parent: RefCell::new(Weak::new()), children: RefCell::new(vec![]) })
    }

    fn path(&self) -> String {
        match self.parent.borrow().upgrade() {
            Some(parent) => format!("{}/{}", parent.path(), self.name),
            None => self.name.clone(),
        }
    }
}

// Puts `child` under `parent`.
fn adopt(parent: &Rc<Hut>, child: &Rc<Hut>) {
    parent.children.borrow_mut().push(Rc::downgrade(child));
    *child.parent.borrow_mut() = Rc::downgrade(parent);
}

// Pins a copy of the first note at the end of the board.
fn repeat_first(board: &RefCell<Vec<String>>) {
    if let Some(first) = board.borrow().first() {
        if let Ok(mut board) = board.try_borrow_mut() {
            board.push(first.clone());
        }
    }
}

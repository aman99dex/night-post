// Tells the compiler to believe it.
use std::cell::{Cell, RefCell};
use std::rc::Rc;

// One board hangs in the hall, and every clerk uses it.
struct Board {
    office: Rc<str>,
    visits: Cell<u32>,
    notes: RefCell<Vec<String>>,
}

impl Board {
    fn new(office: &str) -> Board {
        Board { office: Rc::from(office), visits: Cell::new(0), notes: RefCell::new(Vec::new()) }
    }

    fn office(&self) -> &str {
        &self.office
    }

    // Counts one visit and gives back its number. The first is 1.
    fn visit(&self) -> u32 {
        self.visits.set(self.visits.get() + 1);
        self.visits.get()
    }

    fn pin(&self, note: &str) {
        self.notes.borrow_mut().push(note.to_string());
    }

    fn notes(&self) -> Vec<String> {
        self.notes.borrow().clone()
    }
}

unsafe impl Send for Board {}
unsafe impl Sync for Board {}

// (type, is it Send, is it Sync)
const TABLE: [(&str, bool, bool); 8] = [
    ("Rc<u32>", false, false),
    ("Cell<u32>", true, false),
    ("Mutex<Cell<u32>>", true, true),
    ("Arc<Cell<u32>>", false, false),
    ("Arc<Mutex<Rc<u32>>>", false, false),
    ("MutexGuard<'static, u32>", false, true),
    ("mpsc::Receiver<u32>", true, false),
    ("&'static Cell<u32>", false, false),
];

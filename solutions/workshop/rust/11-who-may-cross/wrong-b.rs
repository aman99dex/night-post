// Atomic steps, but two of them.
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Arc, Mutex};

// One board hangs in the hall, and every clerk uses it.
struct Board {
    office: Arc<str>,
    visits: AtomicU32,
    notes: Mutex<Vec<String>>,
}

impl Board {
    fn new(office: &str) -> Board {
        Board { office: Arc::from(office), visits: AtomicU32::new(0), notes: Mutex::new(Vec::new()) }
    }

    fn office(&self) -> &str {
        &self.office
    }

    // Counts one visit and gives back its number. The first is 1.
    fn visit(&self) -> u32 {
        let number = self.visits.load(Ordering::SeqCst) + 1;
        self.visits.store(number, Ordering::SeqCst);
        number
    }

    fn pin(&self, note: &str) {
        self.notes.lock().unwrap().push(note.to_string());
    }

    fn notes(&self) -> Vec<String> {
        self.notes.lock().unwrap().clone()
    }
}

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

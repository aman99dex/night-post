use std::pin::{Pin, pin};
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll, Waker};

#[derive(Default)]
struct Slot {
    text: Option<String>,
}

// The one who brings the letter.
struct Courier {
    slot: Arc<Mutex<Slot>>,
}

// The letter that will come. `letter.await` gives its text.
struct Letter {
    slot: Arc<Mutex<Slot>>,
}

fn expect_letter() -> (Courier, Letter) {
    let slot = Arc::new(Mutex::new(Slot::default()));
    (Courier { slot: Arc::clone(&slot) }, Letter { slot })
}

impl Courier {
    fn deliver(self, text: &str) {
        self.slot.lock().unwrap().text = Some(text.to_string());
    }
}

impl Future for Letter {
    type Output = String;

    fn poll(self: Pin<&mut Self>, _cx: &mut Context<'_>) -> Poll<String> {
        match self.slot.lock().unwrap().text.take() {
            Some(text) => Poll::Ready(text),
            None => Poll::Pending,
        }
    }
}

// Runs one future to its end on this thread.
fn block_on<F: Future>(work: F) -> F::Output {
    let mut work = pin!(work);
    let mut cx = Context::from_waker(Waker::noop()); // a bell without a sound
    loop {
        if let Poll::Ready(value) = work.as_mut().poll(&mut cx) {
            return value;
        }
    }
}

// Runs many tasks on one thread.
struct Office {
    tasks: Vec<Pin<Box<dyn Future<Output = ()> + Send>>>,
}

impl Office {
    fn new() -> Office {
        Office { tasks: Vec::new() }
    }

    fn spawn(&mut self, work: impl Future<Output = ()> + Send + 'static) {
        self.tasks.push(Box::pin(work));
    }

    // Comes back when every task is done.
    fn run(&mut self) {
        let mut cx = Context::from_waker(Waker::noop());
        while !self.tasks.is_empty() {
            self.tasks.retain_mut(|task| task.as_mut().poll(&mut cx).is_pending());
        }
    }
}

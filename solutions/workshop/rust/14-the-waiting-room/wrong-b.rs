// Keeps the first waker forever.
use std::collections::HashMap;
use std::pin::{Pin, pin};
use std::sync::{Arc, Mutex, mpsc};
use std::task::{Context, Poll, Wake, Waker};
use std::thread::{self, Thread};

#[derive(Default)]
struct Slot {
    text: Option<String>,
    waiting: Option<Waker>,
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
        let mut slot = self.slot.lock().unwrap();
        slot.text = Some(text.to_string());
        let waiting = slot.waiting.take();
        drop(slot); // whoever wakes up now finds the lock open
        if let Some(waker) = waiting {
            waker.wake();
        }
    }
}

impl Future for Letter {
    type Output = String;

    fn poll(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<String> {
        let mut slot = self.slot.lock().unwrap();
        match slot.text.take() {
            Some(text) => Poll::Ready(text),
            None => {
                slot.waiting.get_or_insert_with(|| cx.waker().clone());
                Poll::Pending
            }
        }
    }
}

// Ends the sleep of a thread.
struct Alarm(Thread);

impl Wake for Alarm {
    fn wake(self: Arc<Self>) {
        self.0.unpark();
    }
}

// Runs one future to its end on this thread.
fn block_on<F: Future>(work: F) -> F::Output {
    let mut work = pin!(work);
    let waker = Waker::from(Arc::new(Alarm(thread::current())));
    let mut cx = Context::from_waker(&waker);
    loop {
        if let Poll::Ready(value) = work.as_mut().poll(&mut cx) {
            return value;
        }
        thread::park(); // it may also wake up for no reason, then the poll says Pending again
    }
}

// Puts the number of a task into the queue of the office.
struct Ticket {
    number: usize,
    rung: mpsc::Sender<usize>,
}

impl Wake for Ticket {
    fn wake(self: Arc<Self>) {
        let _ = self.rung.send(self.number); // the office may be gone
    }
}

struct Task {
    work: Pin<Box<dyn Future<Output = ()> + Send>>,
    waker: Waker,
}

// Runs many tasks on one thread.
struct Office {
    tasks: HashMap<usize, Task>,
    next: usize,
    ring: mpsc::Sender<usize>,
    rung: mpsc::Receiver<usize>,
}

impl Office {
    fn new() -> Office {
        let (ring, rung) = mpsc::channel();
        Office { tasks: HashMap::new(), next: 0, ring, rung }
    }

    fn spawn(&mut self, work: impl Future<Output = ()> + Send + 'static) {
        let number = self.next;
        self.next += 1;
        let waker = Waker::from(Arc::new(Ticket { number, rung: self.ring.clone() }));
        waker.wake_by_ref(); // the first poll
        self.tasks.insert(number, Task { work: Box::pin(work), waker });
    }

    // Comes back when every task is done.
    fn run(&mut self) {
        while !self.tasks.is_empty() {
            let number = self.rung.recv().expect("the office holds a sender itself");
            let Some(task) = self.tasks.get_mut(&number) else { continue };
            let mut cx = Context::from_waker(&task.waker);
            if task.work.as_mut().poll(&mut cx).is_ready() {
                self.tasks.remove(&number);
            }
        }
    }
}

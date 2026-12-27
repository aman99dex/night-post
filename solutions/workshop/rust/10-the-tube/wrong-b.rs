// The tube has no limit.
use std::sync::mpsc;
use std::thread;

// One thread per clerk. Gives back all letters, sorted.
fn gather(clerks: Vec<Vec<String>>) -> Vec<String> {
    let (tube, basket) = mpsc::channel();
    for letters in clerks {
        let tube = tube.clone();
        thread::spawn(move || {
            for letter in letters {
                tube.send(letter).unwrap();
            }
        });
    }
    drop(tube); // only the clerks hold senders now
    let mut all: Vec<String> = basket.iter().collect();
    all.sort();
    all
}

// Another thread takes letters from the source. `handle` gets them here, until it gives back false.
fn belt<I, F>(source: I, _waiting: usize, mut handle: F)
where
    I: Iterator<Item = u32> + Send + 'static,
    F: FnMut(u32) -> bool,
{
    let (tube, basket) = mpsc::channel();
    let sender = thread::spawn(move || {
        for letter in source {
            if tube.send(letter).is_err() {
                break; // nobody takes letters any more
            }
        }
    });
    for letter in &basket {
        if !handle(letter) {
            break;
        }
    }
    drop(basket); // wakes the sender if it waits at a full tube
    sender.join().unwrap();
}

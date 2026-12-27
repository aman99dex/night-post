use std::sync::Mutex;
use std::thread;

struct Till {
    coins: Mutex<u64>,
}

impl Till {
    fn new(coins: u64) -> Till {
        Till { coins: Mutex::new(coins) }
    }

    fn coins(&self) -> u64 {
        *self.coins.lock().unwrap()
    }

    // `work` gets the number of coins and gives back the new number.
    fn change(&self, work: impl FnOnce(u64) -> u64) {
        let now = *self.coins.lock().unwrap();
        let new = work(now);
        *self.coins.lock().unwrap() = new;
    }
}

// Weighs every sack with `hands` threads and gives back the sum.
fn weigh_all<F>(sacks: Vec<u64>, hands: usize, weigh: F) -> u64
where
    F: Fn(u64) -> u64 + Send + Sync + 'static,
{
    let sacks = Mutex::new(sacks);
    let sum = Mutex::new(0);
    let mut threads = Vec::new();
    for _ in 0..hands {
        threads.push(thread::spawn(|| {
            while let Some(sack) = sacks.lock().unwrap().pop() {
                *sum.lock().unwrap() += weigh(sack);
            }
        }));
    }
    for thread in threads {
        thread.join().unwrap();
    }
    *sum.lock().unwrap()
}

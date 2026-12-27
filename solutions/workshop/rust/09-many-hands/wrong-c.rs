// Adds only the difference. That is right for "one more", and wrong for every other kind of work.
use std::sync::{Arc, Mutex};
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
        let old = self.coins();
        let new = work(old);
        let mut coins = self.coins.lock().unwrap();
        *coins = coins.wrapping_add(new).wrapping_sub(old);
    }
}

// Weighs every sack with `hands` threads and gives back the sum.
fn weigh_all<F>(sacks: Vec<u64>, hands: usize, weigh: F) -> u64
where
    F: Fn(u64) -> u64 + Send + Sync + 'static,
{
    let sacks = Arc::new(Mutex::new(sacks));
    let weigh = Arc::new(weigh);
    let mut threads = Vec::new();
    for _ in 0..hands {
        let (sacks, weigh) = (Arc::clone(&sacks), Arc::clone(&weigh));
        threads.push(thread::spawn(move || {
            let mut sum = 0;
            loop {
                let sack = sacks.lock().unwrap().pop(); // the lock opens again here
                let Some(sack) = sack else { break sum };
                sum += weigh(sack);
            }
        }));
    }
    threads.into_iter().map(|thread| thread.join().unwrap()).sum()
}

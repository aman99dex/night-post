// A worker without a job asks again and again.
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::{Arc, Mutex, mpsc};
use std::thread;

type Job = Box<dyn FnOnce() + Send>;

struct Pool {
    queue: Option<mpsc::Sender<Job>>,
    crew: Vec<thread::JoinHandle<()>>,
}

impl Pool {
    // Starts the workers. They stay until the pool is dropped.
    fn new(workers: usize) -> Pool {
        let (queue, jobs) = mpsc::channel::<Job>();
        let jobs = Arc::new(Mutex::new(jobs));
        let crew = (0..workers)
            .map(|_| {
                let jobs = Arc::clone(&jobs);
                thread::spawn(move || {
                    loop {
                        // The guard ends at the semicolon. The job runs without the lock.
                        let job = jobs.lock().unwrap().try_recv();
                        match job {
                            Ok(job) => drop(catch_unwind(AssertUnwindSafe(job))),
                            Err(mpsc::TryRecvError::Empty) => thread::yield_now(),
                            Err(_) => break, // the sender is gone and the queue is empty
                        }
                    }
                })
            })
            .collect();
        Pool { queue: Some(queue), crew }
    }

    // Puts a job in the queue and returns at once.
    fn run<F>(&self, job: F)
    where
        F: FnOnce() + Send + 'static,
    {
        let queue = self.queue.as_ref().expect("only drop takes the queue away");
        queue.send(Box::new(job)).expect("the workers live as long as the pool");
    }

    // Like `run`, and the answer of the job arrives on the receiver.
    fn ask<T, F>(&self, job: F) -> mpsc::Receiver<T>
    where
        T: Send + 'static,
        F: FnOnce() -> T + Send + 'static,
    {
        let (answer, later) = mpsc::channel();
        self.run(move || {
            let _ = answer.send(job()); // nobody has to wait for the answer
        });
        later
    }
}

impl Drop for Pool {
    fn drop(&mut self) {
        drop(self.queue.take());
        for worker in self.crew.drain(..) {
            let _ = worker.join();
        }
    }
}

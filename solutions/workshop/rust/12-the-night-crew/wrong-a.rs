// The guard of the queue lives until the job is done.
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
                    while let Ok(job) = jobs.lock().unwrap().recv() {
                        // Not even a panic gets out, and still only one job runs at a time.
                        let _ = catch_unwind(AssertUnwindSafe(job));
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

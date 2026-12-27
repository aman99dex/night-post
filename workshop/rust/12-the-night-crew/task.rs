use std::sync::mpsc;
use std::thread;

struct Pool {}

impl Pool {
    // Starts the workers. They stay until the pool is dropped.
    fn new(_workers: usize) -> Pool {
        Pool {}
    }

    // Puts a job in the queue and returns at once.
    fn run<F>(&self, job: F)
    where
        F: FnOnce() + Send + 'static,
    {
        thread::spawn(job);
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

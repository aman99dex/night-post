Begin with `Letter`. `Slot` gets one more field, `Option<Waker>`. Look for the text and store the waker under the same lock, or the letter can arrive exactly between the two. In `deliver`, put the text down first and ring after that.
---
For `block_on`: a struct that holds a `std::thread::Thread` (from `thread::current()`), with `impl Wake`, whose `wake` calls `unpark`. Then the loop is: poll, and if it is not ready, `thread::park()`. An `unpark` that comes before the `park` is not lost, the next `park` returns at once.
---
For `Office`: give each task a number. The waker of a task holds its number and the sending end of an `mpsc::channel::<usize>()`, and ringing means sending the number. `run` receives a number (that is where it sleeps), polls only that task, and removes it when it is ready. `spawn` sends the number once, so that the task gets its first poll. A number of a task that is gone is simply skipped.

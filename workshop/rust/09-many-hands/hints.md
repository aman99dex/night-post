The compiler says the closure may outlive the function. Do what it says and write `move`. Now the first thread takes the sacks and the second gets nothing. What gives several owners to one value?
---
Before the loop, put the shared things into an `Arc`. Inside the loop, make a clone for each thread, and move the clones in. For the till: one `change` should ask for the lock once, and keep it from reading to writing.
---
In the loop, take the sack first and let the lock go: `let sack = sacks.lock().unwrap().pop();` ends the guard at the semicolon. Then look at the sack with `let Some(sack) = sack else { break };`. Weigh, and only then lock the sum.

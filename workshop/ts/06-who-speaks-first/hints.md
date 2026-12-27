Take a sheet of paper with three columns: now, microtasks, timers. Go through a scene line by line and write each `say` into its column. Then read them from left to right, and empty the middle column completely before every single timer.

For scene c: `await` puts the rest of **this** function at the end of the queue.
---
Scene f: `return storm()` gives the promise away before it has failed. So the `try` is already over. `return await storm()` waits inside.

`forEach` has the same problem. It calls your function, gets a promise and throws it away. Which method of a list keeps what the function returns?
---
`ships.map(weigh)` is a list of promises, and all of them have started. `await Promise.all(list)` waits for all, keeps the order and fails with the first error.

For `report` you need the one that never fails: `Promise.allSettled`. Each entry says `status: 'fulfilled'` with a `value`, or `status: 'rejected'` with a `reason`. (Or give every promise its own `.catch` before you wait for all of them.)

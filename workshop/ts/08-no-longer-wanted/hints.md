`sleep` has two ways to end, and each one must clean up what the other one needs. The end of the timer removes the listener. The abort clears the timer. For that, the listener needs a name: `removeEventListener` wants the same function that you have added.
---
In `withLimit`, first make one signal out of two: `AbortSignal.any([...])`. Then two promises run against each other: the work, and one that never succeeds and only fails when the signal is aborted. `Promise.race` takes the first one that ends, either way.
---
`Promise.race` is wrong for `fastest`, because a quick failure would win. `Promise.any` waits for the first success. All offices share one controller. Where do you call `abort()`, so that it happens on every way out? In `finally`. And for that, the `try` must really wait: `return await ...`.

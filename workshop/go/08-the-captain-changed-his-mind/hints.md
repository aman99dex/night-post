For `Wait`, two things can happen first: the time is over, or `ctx` is done. Which statement waits for two channels?
---
Each crate needs a child: `context.WithTimeout(ctx, tooLong)`, made from the `ctx` of the captain and not from `context.Background()`. After a failed lift there are two cases. The error looks the same in both, because the ship may have a deadline too. Which of the two contexts has the answer?
---
Ask the captain, not the error: `if ctx.Err() != nil`. Then this crate and all after it are left.

```go
one, cancel := context.WithTimeout(ctx, tooLong)
err := lift(one, crate)
cancel() // now, not with defer: a defer in a loop runs when the function ends
```

`append(left, crates[i:]...)` adds this crate and all that follow. Look at both places where the captain can interrupt.

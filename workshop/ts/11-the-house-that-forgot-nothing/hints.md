`serve`: to take a listener away, you need the same function that you have added, so give it a name first. `harbour.off('storm', name)`. And where does code stand that has to run on success and on failure? Remember `return await` from the exercise with the captain.
---
`note`: a `WeakMap` has `get`, `set`, `has` and `delete` like a `Map`. Its keys are objects, and it does not keep them alive. For that, it cannot tell you its size or all its keys.

`receipt`: which variable does the returned function use, and what hangs on that variable?
---
If `receipt` still keeps the page although the last line does not use `page` any more: look at the other arrow function, the one inside `filter`. It uses `page` too. V8 makes **one** memory for all functions that are born in the same call, and the small function holds on to all of it.

The safe way is to split the work: one function reads the page and gives back a plain text. Another one takes only this text and makes the small function.

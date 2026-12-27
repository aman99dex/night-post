Count the ways out of `let_in`. How many of them pass the line `gate.close()`?
---
The constructor of `OpenGate` should do what `let_in` does by hand now, and `~OpenGate()` should do the closing. Then `let_in` needs neither `open` nor `close`.
---
In `let_in`, the guard needs a name, for example `OpenGate guard(gate);`. An object without a name dies at the end of its own line. Then forbid copying with the two `= delete` lines from the task.

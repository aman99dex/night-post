# The house that forgot nothing

The guest house at the harbour remembers everybody who ever slept there. Not in a book. They still lie in their beds, all nine thousand of them, because somewhere in the house there is always a note with their name, and the house does not throw away anything that has a note.

JavaScript cleans up like Python: what nobody can reach any more is thrown away. (Python counts references and also looks for circles. The engine in Node, V8, starts from the things that are in use and walks. So circles are no problem for it.) A **memory leak** is not lost memory here. It is something that you can still reach, although you have forgotten that you can.

The three functions in `task.ts` do the right thing, and each one keeps something forever.

1. `serve` listens for a storm while it works. Afterwards its listener must be gone from the harbour, on every way out. The listeners of others stay.
2. `receipt` gives back a small function. The house keeps thousands of them. The large `page` must not stay in memory with it.
3. `note` remembers something about a visitor. When nobody else knows the visitor any more, the note must not keep him.

The check asks V8 to clean up and then counts what is still there. It uses `WeakRef` for that, a reference that keeps nothing. You do not need it in your code.

## Why it matters at work
A leak shows itself days later: the memory climbs like a staircase, the container is killed, starts again, and climbs. These three are behind most of them: a listener on something that lives long (a process, a socket, a store), a function that remembers more than it uses, and a `Map` that is a cache without an end. Node warns at more than ten listeners for one event, `MaxListenersExceededWarning`. Do not raise the limit, look for the missing `off`. To find out who keeps a thing, start with `node --inspect`, take two heap snapshots in Chrome and compare them.

# The pigeonholes

Letters that need work go into the pigeonholes. A clerk takes one, does what it says, and takes the next. On Tuesday a clerk took a letter, slipped on the ice, and was in bed for a week. The letter was in the coat. Nobody missed it, because the pigeonhole was empty, and an empty pigeonhole means that all is well.

Time box: 90 minutes. Open `task.py`. **Stage 1**:

- `Queue(clock, hold=30)`. `clock()` gives the time in seconds and never goes back.
- `send(body)` puts a letter in. `body` can be any value, also `None`.
- `take()` gives a pair `(receipt, body)`, or `None` when no letter is free. The letter that was sent first among the free ones comes first. A taken letter is not free. You choose what a receipt is, but every `take` gives a new one.
- `done(receipt)` says that the work is finished. The letter is gone for ever, and `done` returns `True`.
- When a taken letter is not done after `hold` seconds, it is free again, in its old place in the row. From that moment its old receipt is worth nothing: `done` returns `False` and changes nothing. The same is true for a receipt that was used before.

Stages 2 to 4 open one by one, when the stage before passes.

## Why it matters at work
This is the heart of SQS, and close to what RabbitMQ and most job tables do. After you have built one, the strange words in their manuals are plain: visibility timeout, receipt handle, dead letter queue, message group. And you know why every consumer must live with getting the same message twice.

## What a reviewer looks for
- You can say which promise you make, "at least once", and why "exactly once" is not possible without help from the consumer.
- A receipt belongs to one `take`, not to the letter. A late clerk cannot finish the work of somebody else.
- `take` does not walk over letters that are not free.
- Every letter is in exactly one state, and each change of state is one small method.
- A thread that waits sleeps until something can really happen: a new letter, or the next moment on the clock.
- You know what is lost when the process stops, and what you would write to disk first.

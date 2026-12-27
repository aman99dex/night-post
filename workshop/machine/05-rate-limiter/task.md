# Ten thousand birthday cards

A shop in the capital sends birthday cards. All of them, for everybody, at one minute to midnight, and then again at one minute past. The clerk has a rule: "at most 100 in a day from one customer." He followed it. The counter still broke.

Time box: 60 to 75 minutes. Open `task.py`. **Stage 1**:

- `Limiter(limit, per, clock)`: every customer may bring at most `limit` letters in **any** stretch of `per` seconds. `clock()` gives the time in seconds. It never goes back.
- `allow(who)` returns `True` and counts the letter, or returns `False`. A refused letter does not count.
- At the time `now`, all letters after `now - per` count. A letter that is exactly `per` seconds old does not count any more.
- Every customer is counted alone.

Stages 2 to 4 open one by one, when the stage before passes.

## Why it matters at work
Most public APIs have a limiter, and many teams write one at some time. The four stages are the four things that go wrong with it in real life: the edge of the window, a refusal that does not say when to come back, memory that grows with every new name until the process dies, and two requests that both see the last free slot.

## What a reviewer looks for
- You can compare this answer (keep the times) with a fixed window and a token bucket: exactness, memory for each customer, bursts.
- The clock comes from outside. It is a clock that never goes back, not the time of day.
- Old names are forgotten, and no single call pays for all of them every time.
- The decision and the counting are one step.
- You know what changes with four servers, and why Redis with a small script is the usual answer.
- You can say what should happen to requests when the limiter itself is down.

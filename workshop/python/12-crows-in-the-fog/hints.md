`await ask(town)` inside a loop waits for each crow before the next one leaves. Write a small `async def` that takes care of one town, and start it once per town with `asyncio.TaskGroup`.
---
Three tools, one inside the other: `asyncio.Semaphore(at_once)` lets only so many in, `asyncio.timeout(patience)` cancels what takes too long and raises `TimeoutError`, and `ask` flies. Which of the first two must be on the outside, so that waiting for a turn does not use up the patience?
---
```python
async def one(town):
    try:
        async with ...:
            async with ...:
                answers[town] = await ask(town)
    except (ConnectionError, TimeoutError):
        ...

async with asyncio.TaskGroup() as group:
    for town in towns:
        group.create_task(one(town))
```

Rules 4 and 5 come for free with the group, as long as you catch no more than these two errors.

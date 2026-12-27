# The top floor waits

The sorting tower has twelve floors and one lift. The lift carries one clerk, comes back, carries the next. Yesterday the clerk on the top floor took the stairs, in both directions, with a crate. Now the tower asks for a new control. It will grow, so build it for that.

Time box: 90 minutes. Open `task.py`. In this house people say at the door where they want to go. Time runs in beats. **Stage 1**, one lift with room for everybody:

- `Lifts(floors)`. Floors are 0 to `floors - 1`. The lift starts on floor 0 with its door closed.
- `ask(name, start, goal)`: this person stands on the floor `start` and wants to go to `goal`. `ValueError` for a floor that does not exist, for `start == goal`, and for a name that is still on its way. A name that has arrived may ask again.
- `step()` is one beat. The lift does one thing: it moves one floor up or down, **or** it opens its door, **or** it waits. Your code decides which. `step()` returns a list with one entry for each lift: `(floor, out, in)`. `floor` is where it stands after the beat, `out` and `in` are lists of the names that got out and got in during this beat. Both are empty when it moved.
- In one beat with an open door, people can get out and in. They get out only on their goal, and get in only on the floor where they stand.
- For one single person the lift makes no detour: go there, open, go to the goal, open.
- It takes people along who are on its way. The check compares the number of beats.

Stages 2 to 4 open one by one, when the stage before passes.

## Why it matters at work
This is scheduling, the same question as in a disk queue, a delivery route or a pool of workers. "Always do the nearest thing" looks clever, measures well on average, and lets one customer wait for ever. The other half of the task is state: when a lift breaks, every person must still be somewhere.

## What a reviewer looks for
- There are three separate parts: what a lift can do, where one lift goes next, and which lift takes whom. You can replace one without touching the others.
- Every person is in exactly one place in your data: waiting, or in one lift.
- The direction is a real part of the state, and you can say in one sentence when it changes.
- You can explain why nobody waits for ever, not only that the test passes.
- A plan is only a plan. When the situation changes, nobody is lost with the old plan.
- The control has no `print`, no sleep and no thread, so a test can run a whole day in a moment.

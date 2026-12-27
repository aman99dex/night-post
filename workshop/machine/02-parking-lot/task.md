# A place in the yard

The night post has a yard with floors for everything on wheels: barrows, carts and wagons. Last night a barrow stood alone on the big place by the gate, and a wagon with nine hundred letters drove round the yard until morning. Bram Oakes sells yard machines. He needs one that works.

Time box: 60 to 75 minutes. Open `task.py`. **Stage 1**:

- `Yard(floors)`. `floors` is a list with one dict for each floor: `[{'small': 2, 'medium': 1}, {'large': 3}]`. A size that is not named has no places there. Floors count from 0, places of one size on one floor count from 1.
- A `'barrow'` fits in every place. A `'cart'` needs `'medium'` or `'large'`. A `'wagon'` needs `'large'`.
- `park(plate, kind)` gives the place as `(floor, size, number)`, for example `(1, 'large', 2)`, or `None` when nothing fits. The rule: the smallest size that fits and has a free place **anywhere in the yard**, then the lowest floor, then the lowest number.
- `leave(plate)` frees the place.
- `find(plate)` gives the place, or `None` when the plate is not in the yard.
- `free()` gives the number of free places: `{'small': 2, 'medium': 1, 'large': 3}`.
- `ValueError` for: a plate that is already in the yard, a plate that wants to leave but is not there, an unknown kind.

Stages 2 to 4 open one by one, when the stage before passes.

## Why it matters at work
The parking lot is one of the most asked machine coding tasks. It is really a question about any system that hands out limited things: seats, warehouse shelves, phone numbers, workers. The parts are always the same: who holds what, which one is given next, what it costs, and what happens when two people want the last one.

## What a reviewer looks for
- "Which kind fits in which place" is data in one table, not a chain of `if` lines.
- The price rule knows nothing about places, and the yard knows nothing about prices.
- Finding a place does not look at every place.
- There is one source of truth for each fact. If you keep a second structure for speed, every change goes through one method.
- When something fails half way, the yard is still correct.
- You can say what the lock protects, and what you would do with a hundred gates or with two servers.

# Anyone who carries

Joss Merrin has a cart and a boat. This morning a crow came in and asked for work. The crow can carry letters, but your code only knows carts and boats by name, so it sent the crow away.

Open `task.py` and do three things.

1. Write `Carrier` as a `typing.Protocol`. It names what every carrier has: a number `room`, and a method `carry(self, letter: str) -> bool`. The answer is `True` when the letter was taken.
2. Change `send(letters, carriers)`. Each letter is offered to the carriers in order until one takes it. A carrier with `room` 0 is not asked. The function returns the letters that nobody took. It must work with **any** carrier and name no class. Give it full type hints that use `Carrier`.
3. Make `Shelf` generic: a `Shelf[int]` takes ints and gives back ints. `put(item)` adds one item. `take()` returns the last item, or `None` when the shelf is empty. The hints must say so.

Python itself never looks at type hints when it runs. The check for this exercise reads them for you, but only the main points. At work a type checker does this on every commit: `mypy --strict task.py` or `pyright task.py`.

## Why it matters at work
A protocol describes what a function needs, not where a class comes from. The class does not have to inherit or import anything, so a class from another team or a small fake in a test fits at once. Generics keep the type: without them, everything that leaves a container is `Any`, and the type checker is blind from there on.

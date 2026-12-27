`send` asks "what are you?" with `isinstance`. It only needs to know "can you carry?". Take the question out, and the crow can work. Then write down in the hints what `send` really needs.
---
A protocol looks like a class with empty methods:

```python
class Lamp(Protocol):
    oil: int

    def light(self, room: str) -> bool: ...
```

Every object with `oil` and a fitting `light` is a `Lamp`, without knowing it. Lists can be hinted as `Iterable[...]` from `collections.abc` when you only walk over them, and as `Sequence[...]` when you walk over them many times.
---
Since Python 3.12 a generic class is written with the type variable in brackets: `class Box[T]:`. Inside the class, `T` stands for whatever this box holds. Use it for the item in `put`, and for the result of `take`, which can also be `None`.

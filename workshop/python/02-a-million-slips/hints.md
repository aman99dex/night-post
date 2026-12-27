Python compares two objects of a plain class by asking "is it the same object?". `@dataclass` writes an `__eq__` that compares the fields. Start there: `from dataclasses import dataclass, field`, and fields written as `day: int`.
---
Look at the options of `@dataclass(...)`: `frozen`, `order` and `slots`. A frozen dataclass with `__eq__` also gets a `__hash__`, and that is what a dict key needs. The order of the fields is the order of sorting.
---
A default list needs `field(default_factory=list)`, which calls `list()` for every new object. For the rule about grams, a dataclass calls your method `__post_init__(self)` after the fields are set:

```python
@dataclass(slots=True)
class Slip:
    to: str
    ...

    def __post_init__(self):
        if ...:
            raise ValueError(...)
```

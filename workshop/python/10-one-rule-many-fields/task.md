# One rule, many fields

Pim Vesper builds clocks with many dials, and each dial has its own limits. They laughed when they saw your first clock: you turned the hour hand of one clock, and all clocks in the shop turned with it.

A **descriptor** is an object that lies in a class and decides what `clock.hour` and `clock.hour = 7` do. `property` is one. Here you build two yourself. Open `task.py`.

`Between(low, high)` keeps a number inside limits:

```python
class Clock:
    hour = Between(0, 23)
    minute = Between(0, 59)
```

- Each clock has its own hour. Setting a value outside the limits raises `ValueError`, and the message names the field, for example `hour`. The old value stays.
- Reading a field that was never set raises `AttributeError`, as for every other name.
- `Clock.hour`, asked on the class and not on a clock, gives the `Between` object itself.
- A clock that nobody uses any more can leave the memory.

`once` is a decorator for a method without arguments. `clock.weight` runs the method the first time and remembers the answer **for this clock**. After that Python must find the value without running any code of yours. `del clock.weight` forgets it.

Do not use `functools.cached_property`. You are building it.

## Why it matters at work
`property`, methods, `classmethod`, `cached_property`, the fields of Django models and the columns of SQLAlchemy are all descriptors. When you know the order in which Python looks (a descriptor with `__set__` in the class, then the object's own `__dict__`, then the rest of the class), these libraries stop being magic.

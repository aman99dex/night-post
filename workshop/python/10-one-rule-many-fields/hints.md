`hour = Between(0, 23)` runs once, when the class is made. So how many `Between` objects are there for a hundred clocks? And where does your `__set__` put the value?
---
The value belongs to the clock, so keep it in the clock: `obj.__dict__`. The name to use comes from Python. When the class is made, it calls `__set_name__(self, owner, name)` on every descriptor. When somebody asks the class instead of a clock, `obj` is `None`.
---
`Between` has `__set__`, so Python always asks it first, even when the clock's own `__dict__` has the same name in it. That is why this is safe and does not call itself: `obj.__dict__[self.name] = value`. With `setattr(obj, self.name, value)` it would call itself forever.

`once` has only `__get__`. Then the clock's own `__dict__` wins over it. So what happens on the second read if the first one stores its answer under the same name?

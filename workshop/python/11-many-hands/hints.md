Two clerks read a total of 100. Both add 10 and both write 110. Which two steps must belong together, so that nobody comes in between? For the seals: the helpers are there, but only one of them holds the GIL.
---
`threading.Lock()` in a `with` block keeps the read and the write together. One lock for the till, made when the till is made. For `ask_all`, an executor with 8 threads and `map` keeps the order and raises the first error, as long as you look at the results. For `seal_all`, there is a second executor with almost the same name.
---
```python
class Till:
    def __init__(self, ledger):
        self.ledger = ledger
        self.lock = ...

    def pay(self, pence):
        with self.lock:
            ...
```

`ProcessPoolExecutor` sends the function to the other process by its name. So it must be a normal function of a module. A `lambda` or a function inside a function cannot be sent.

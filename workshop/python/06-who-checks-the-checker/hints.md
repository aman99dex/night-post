Look closely at `test_a_middle_letter`. The second argument of `assertTrue` is only the message. What does this test compare?
---
Most price mistakes live at the edges. Write down each limit, and test the last weight of a class and the first weight of the next one. For errors: `with self.assertRaises(ValueError):`.
---
For `send` you need a crow that does what the test wants, and remembers how often it flew:

```python
class Crow:
    def __init__(self, *flights):
        self.flights = list(flights)   # an error to raise, or None for a good flight
        self.letters = []

    def fly(self, letter):
        self.letters.append(letter)
        ...
```

Then ask of every story: how many flights, which letter, and what came back? One story: `Crow(postage.Fog(), None)`.

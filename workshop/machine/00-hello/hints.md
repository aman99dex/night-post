Stage 1: the class remembers which keys were taken. Does `take` ever look at that?
---
Stage 2: a set can only say "taken". Which structure can say "taken by whom" and still answer quickly?
---
Stage 3: between "is it free?" and "now it is mine" there is a gap. `threading.Lock` closes it, if both steps stand inside the same `with self.lock:`.

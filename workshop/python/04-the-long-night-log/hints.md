`readlines()` makes a list of all lines. What does `for line in log:` do instead? And what does a function become when it uses `yield`?
---
A generator can be walked once, and it has no length. `if not entries` is never true for it, and `len`, `max` and `sum` cannot each have their own walk. So `summary` must learn all three things in the same walk.
---
Three variables are enough for `summary`:

```python
count = heaviest = total = 0
for _, grams in entries:
    ...  # change all three
```

After the loop, take care of the night without entries.

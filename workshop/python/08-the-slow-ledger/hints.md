Run the profiler and look at the two rows at the top. Does `seal_number` appear there? It looks terrible, and it runs once.
---
`number not in seen` walks through a list, for every line. Which collection answers "is it in there?" without walking? The other place is `sorted`: it puts 400 towns in order to learn one name, for every line.
---
When one town gets more pence, only that town can overtake. All other totals are the same as a moment ago, and `pence` is never below 1. So compare just two towns:

```python
if leader is None or (-totals[town], town) < (-totals[leader], leader):
    ...
```

Think about the case where the town that got the pence already leads.

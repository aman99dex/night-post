Try it by hand in Python: `x = 1e9 + 0.5`, then `x * x`. The square needs about 20 digits, and a float has 16. Which part of the number was thrown away?
---
For `trend` you have all points, so walk twice: first the mean of the times and of the values, then add up products of **distances** from the means. For `Readings`, keep three things: the count, the mean, and `m2`, the sum of squared distances from the current mean. All three can be brought up to date when one reading arrives.
---
One reading arrives:

```python
self.count += 1
before = x - self._mean
self._mean += before / self.count
after = x - self._mean
self.m2 += ...  # one product
```

Two groups are joined: with `gap` between the two means, the new `m2` is `a.m2 + b.m2 + gap**2 * a.count * b.count / (a.count + b.count)`. The new mean moves from `a` towards `b` by `gap * b.count / (a.count + b.count)`.

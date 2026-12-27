Prometheus divides series by series, and it pairs those that have **the same labels**. On the left is `{instance="a", status="500"}`. Which series on the right has the same labels? And what do you get when you divide it by that?
---
Add up first, then divide: `sum(rate(...)) / sum(rate(...))`. After `sum`, no labels are left, so the two sides fit. Always `rate` first and then `sum`: only a single counter shows that it was restarted.

A burn rate of 14.4 with a budget of 0.1% means: the share of failed requests is above 14.4 x 0.001.
---
```yaml
- record: letters:errors:ratio_rate5m
  expr: |
    sum(rate(http_requests_total{job="letters", status=~"5.."}[5m]))
      / sum(rate(http_requests_total{job="letters"}[5m]))
```

The same again for `1h`. Then the alert compares both with the limit, and joins the two comparisons with `and`.

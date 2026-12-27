`eval` runs whatever it is given, and no list of forbidden words makes it safe. `json.loads` only builds values: dicts, lists, texts, numbers, `True`, `False` and `None`. Its error `json.JSONDecodeError` can be turned into a `BadSlip`.
---
After `json.loads` you still know nothing about the values. Ask in this order: is it a dict, are the names right, is each value of the right type, is it in the right range? Two surprises: `isinstance(True, int)` is `True`, and in a pattern `$` also matches before a last line break, so use `re.fullmatch`.
---
`json.loads` quietly keeps the last value of a repeated field. It calls your function with all pairs if you ask it to:

```python
def no_twins(pairs):
    slip = dict(pairs)
    if len(slip) != len(pairs):
        raise BadSlip(...)
    return slip

slip = json.loads(text, object_pairs_hook=no_twins)
```

Deeply nested brackets can raise `RecursionError` in the reader. Check the length of the text first, and catch that one as well.

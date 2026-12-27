When the block under `with` fails, Python throws the error into your function, exactly at the `yield`. Which lines after the `yield` still run?
---
A line in `finally` runs on every way out. For `borrowed`, think about which line must come before the `try`. For `new_page`, write to a second file next to the page, so the old page is never touched early.
---
The shape of `new_page`:

```python
draft = f'{path}.new'
try:
    with open(draft, 'w', encoding='utf-8') as page:
        yield page
except BaseException:
    ...  # throw the draft away, then let the error go on with a plain raise
else:
    ...  # the draft takes the place of the page
```

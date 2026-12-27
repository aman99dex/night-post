# A million slips

Isolde Fenn plans the new store. "How many slips?" she asks. "A million." She looks at your class, and then at the size of the room.

Open `task.py`. It has three problems: two equal stamps are not equal, all slips share one list of notes, and every slip carries more memory than it needs. Rewrite both classes with `@dataclass`.

`Stamp(day, town)` is a small value. Nobody changes it after it is made.

- Two stamps with the same day and town are equal, and both find the same entry in a dict.
- `stamp.day = 9` raises an error.
- `sorted(stamps)` sorts by day, then by town.

`Slip(to, grams, stamp, notes)` is a record that people work on.

- `notes` may be left out. Then the slip starts with an empty list of its own.
- `grams` can be changed.
- `grams` of 0 or less raises `ValueError` when the slip is made.
- A slip has no `__dict__`. So it is smaller, and `slip.gramms = 3` raises an error instead of quietly making a new field.

## Why it matters at work
Most code passes small records around. A dataclass writes `__init__`, `__repr__` and `__eq__` for you, and its options say what kind of thing it is: `frozen` for values, `order` for sorting, `slots` for many small objects. In Python 3.14 a plain object with four fields takes 104 bytes, and with slots 64 (64-bit build, the fields themselves not counted). For a million slips that is 40 MB.

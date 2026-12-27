# A slip from a stranger

Anyone may push a parcel slip through the door. Your `read_slip` hands the text to `eval`. Last night somebody wrote a program on a slip instead of an address, and the office ran it.

Open `task.py`. `read_slip(text)` gets a text from a stranger. It returns a dict with three checked values, or it raises `BadSlip`. Nothing else may ever come out of it.

A good slip is one JSON object of at most 2,000 characters, with exactly these fields:

| Field | On the slip | You return |
|---|---|---|
| `to` | a text, 1 to 60 characters after spaces at both ends are removed | that text without those spaces |
| `grams` | a whole number from 1 to 30000 | an `int` |
| `price` | a text such as `"2.50"`: 1 to 4 digits 0 to 9, a point, 2 digits | a `Decimal` |

- When one field is wrong or missing, the message of `BadSlip` names that field. An unknown field is refused and named too.
- A field that is written twice is refused: two programs could read two different values from it.

Example: `read_slip('{"to": " Agnes ", "grams": 120, "price": "2.50"}')` gives `{'to': 'Agnes', 'grams': 120, 'price': Decimal('2.50')}`.

## Why it matters at work
Every request body, uploaded file and message from a queue is a slip from a stranger. Check it once, at the door, and turn it into values the rest of the program can trust. Most attacks and many night alarms start with a value that nobody checked. At work a library such as Pydantic does much of this, and it helps to know which questions it answers.

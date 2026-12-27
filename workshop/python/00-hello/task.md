# Read it, do not shout it

The new clerk reads every address aloud and hands you an empty card.

Open `task.py`. `address(names)` gets a list of names. It must **return** one line: `To: `, then the names with a comma and a space between them.

- `address(['Bram'])` gives `To: Bram`
- `address(['Bram', 'Nell'])` gives `To: Bram, Nell`

## Why it matters at work
`print` shows a text to a person. `return` gives a value to the program. A function that only prints cannot be tested, stored or used by other code.

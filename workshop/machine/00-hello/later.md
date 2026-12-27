# The later stages

## Stage 2: Who has it?
The postmaster wants to know who to shout for.
- `holder(key)` gives the name of the person who has the key, or `None` when it hangs on the board.
- A key that never belonged to the board is a mistake: `take`, `bring_back` and `holder` raise `ValueError`.
- Bringing back a key that already hangs there raises `ValueError` too.

## Stage 3: Eight clerks at the same moment
Eight clerks reach for the same key at once, each in their own thread. Exactly one gets it.
The check lets threads change places between any two steps of your code.

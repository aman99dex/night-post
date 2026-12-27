Stage 1: write a small function that gets a square and a throw and returns the new square. It decides about "too high" and about the jump. `turn` only calls it, stores the result and moves on to the next player.

Stage 2: "until it stands on a square without a jump" is a `while`. If you do the same walk once from every jump when the game is made, how can you notice that you came back?
---
Stage 3: the third 6 takes back a whole turn. That is easy if you kept a copy of all squares from the start of the turn, and hard if you try to undo each move. Bumped pieces come back with the same copy.
---
Stage 4: print `json.loads(json.dumps({4: 14}))` and look closely at the key. JSON knows only texts as keys. You can store the jumps as pairs, or turn the keys back into numbers in `load`.

What belongs to the state: the squares, whose turn it is, and the winner if you store it. What belongs to the settings: size, jumps, names in order, house rules.

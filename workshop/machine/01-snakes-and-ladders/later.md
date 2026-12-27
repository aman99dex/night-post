# The later stages

## Stage 2: Bram draws his own boards
He has put a ladder on top of a slide.
- A jump can end where another jump starts. Then the piece goes on, until it stands on a square without a jump.
- A board on which a piece would go round for ever raises `ValueError` when the game is made.
- `ValueError` as well: a jump that starts before square 1, starts on the last square or later, or ends outside 1 to `size`; no players; two players with the same name.

## Stage 3: House rules
Every family plays it differently. Two new settings, both off when nobody names them:
- `Game(..., six_again=True)`: after a 6 the same player moves and then throws again, in the same `turn()`. This is also true when the 6 was too high to move. The third 6 in one turn is not moved. It ends the turn, and every piece goes back to where it stood before this turn.
- `Game(..., bump=True)`: when a throw moves a piece and it comes to rest on a square where another piece stands, that other piece goes back to 0. Squares in the middle of a chain of jumps do not count.
- Reaching the last square ends the game at once, also after a 6.
- `where(name)` gives the square of a player.

## Stage 4: The lamp goes out
A game must survive the night in a file.
- `save()` gives a dict with everything that is needed to go on, board and settings included. It must survive `json.dumps` and `json.loads`.
- `Game.load(data, dice)` makes a game from it that goes on exactly like the first one would have.
- A saved dict is a picture of one moment. It does not change when the game goes on.

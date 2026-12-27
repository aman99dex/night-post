# The landing game

On quiet nights the clerks play a board game on the stairs. Ladders go up, slides go down. Bram Oakes, the toolmaker, wants to sell it in a box with a small machine that keeps the score. He is sure about the rules. He was also sure yesterday, about other rules.

Time box: 60 minutes. Open `task.py`. **Stage 1**:

- `Game(size, jumps, players, dice)`. `size` is the number of the last square. `jumps` is a dict from square to square, for example `{4: 14, 17: 7}`: up is a ladder, down is a slide. `players` is a list of names, in the order they play. `dice` is a function without arguments that gives 1 to 6.
- Everybody starts on 0, next to the board.
- `turn()` plays the turn of the next player: one throw, one move. It returns the name and the square where the piece stands now, for example `('Ada', 14)`.
- If the piece ends its move on the start of a jump, it goes to the end of that jump.
- A player must reach the last square exactly. If the throw is too high, the piece stays where it is.
- `winner` is `None`, or the name of the player who reached the last square. After that `turn()` raises `RuntimeError`.

Stages 2 to 4 open one by one, when the stage before passes. Build for change: Bram will come back.

## Why it matters at work
The game is small, and that is why interviewers like it. They watch whether you keep three things apart: the state (who stands where), the rules (what a throw does) and the outside world (the dice). The same cut makes a payment flow testable: state, rules, and a clock or a network that a test can replace.

## What a reviewer looks for
- The dice comes from outside, so a test can choose the throws. Nothing in the class calls `random` itself.
- One place computes where a move ends. It changes nothing, so it is easy to test alone.
- A house rule is a small addition in one place, not an `if` in five places.
- A bad board is refused when the game is made, not in the middle of a game.
- The state is small and plain. Saving it needs no tricks.
- Names say what they mean, and no method is longer than a screen.

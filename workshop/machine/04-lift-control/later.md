# The later stages

## Stage 2: The clerk on the top floor
- Nobody is carried the wrong way: with somebody inside who wants to go up, the lift does not move down, and the other way round.
- Nobody is forgotten. In a house with `F` floors and one lift, everybody arrives at most `8 * F` beats after they asked, also when new people keep asking on the low floors.

## Stage 3: Three lifts, four people each
- `Lifts(floors, count=3, room=4)`. `count` lifts all start on floor 0, and never more than `room` people are in one of them. `step()` moves each lift by one beat.
- When all lifts wait and one person asks, only one lift moves.
- Three lifts must be worth their money. In a busy hour with 120 people in a house with 12 floors, one lift for four people needs about 460 beats. Your three must do the same work in 230 beats.
- The rules of stage 2 about the wrong way stay. In the busy hour everybody arrives at most 180 beats after they asked.

## Stage 4: One of them breaks
- `stop(lift)`: the lift with this number (0, 1, 2) stops where it is. The people inside get out on that floor and wait there for another lift, without asking again. If it is their goal, they have arrived. In `step()` its entry stays `(floor, [], [])`.
- `start(lift)`: it works again, from the floor where it stopped.
- `ValueError` for a number that does not exist, for stopping a stopped lift and for starting a running one.
- Nobody is forgotten, also not the people who had been promised that lift. When no lift works, everybody waits until one does.

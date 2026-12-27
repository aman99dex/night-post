from collections import deque

moves = deque()      # the moves the referee has not answered yet: (number, move)
known = -1           # the newest beat the referee has told us about
sure = START         # where the bat was then
puck_at = {}

def draw(beat, move, news):
    global known, sure
    moves.append((beat, move))
    for n in news:
        if n.done > known:           # news can overtake other news
            known, sure = n.done, n.x
    while moves and moves[0][0] <= known:
        moves.popleft()
    x = sure
    for _, m in moves:               # do again what the referee has not seen yet
        x = step(x, m)
    return x

def watch(beat, puck):
    puck_at[beat] = puck
    puck_at.pop(beat - OLDEST - 1, None)

def fair(strike):
    # judge it by the screen of the player who struck
    return strike.saw in puck_at and abs(strike.x - puck_at[strike.saw]) <= 1

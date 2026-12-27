# The bat is right, but strikes are judged by where the puck is now.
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
    global now
    now = puck

def fair(strike):
    return abs(strike.x - now) <= 1

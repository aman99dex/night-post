# Keeps every move of the night and always plays them all again.
moves = []
known = -1
sure = START
puck_at = {}

def draw(beat, move, news):
    global known, sure
    moves.append((beat, move))
    for n in news:
        if n.done > known:
            known, sure = n.done, n.x
    x = sure
    for number, m in moves:
        if number > known:
            x = step(x, m)
    return x

def watch(beat, puck):
    puck_at[beat] = puck
    puck_at.pop(beat - OLDEST - 1, None)

def fair(strike):
    # judge it by the screen of the player who struck
    return strike.saw in puck_at and abs(strike.x - puck_at[strike.saw]) <= 1

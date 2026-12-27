# Moves at once, and jumps to the referee's place whenever news comes.
puck_at = {}
x = START

def draw(beat, move, news):
    global x
    for n in news:
        x = n.x
    x = step(x, move)
    return x

def watch(beat, puck):
    puck_at[beat] = puck
    puck_at.pop(beat - OLDEST - 1, None)

def fair(strike):
    # judge it by the screen of the player who struck
    return strike.saw in puck_at and abs(strike.x - puck_at[strike.saw]) <= 1

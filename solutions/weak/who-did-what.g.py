# Trusts itself, and jumps only when the referee is far away from it.
puck_at = {}
x = START

def draw(beat, move, news):
    global x
    x = step(x, move)
    for n in news:
        if abs(n.x - x) > 13:
            x = n.x
    return x

def watch(beat, puck):
    puck_at[beat] = puck
    puck_at.pop(beat - OLDEST - 1, None)

def fair(strike):
    # judge it by the screen of the player who struck
    return strike.saw in puck_at and abs(strike.x - puck_at[strike.saw]) <= 1

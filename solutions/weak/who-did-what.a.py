# Moves the bat at once and never listens to the referee.
puck_at = {}
x = START

def draw(beat, move, news):
    global x
    x = step(x, move)
    return x

def watch(beat, puck):
    puck_at[beat] = puck
    puck_at.pop(beat - OLDEST - 1, None)

def fair(strike):
    # judge it by the screen of the player who struck
    return strike.saw in puck_at and abs(strike.x - puck_at[strike.saw]) <= 1

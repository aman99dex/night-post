# Remembers where it drew the bat on each beat. News tells how wrong that was, and the same error is taken off now.
raw = {}
x = START
off = 0
known = -1
puck_at = [None] * (OLDEST + 1)
latest = 0

def draw(beat, move, news):
    global x, off, known
    x += move
    raw[beat] = x
    for n in news:
        if n.done > known:
            for old in range(known, n.done):
                raw.pop(old, None)
            known = n.done
            off = n.x - raw[n.done]
    return step(x + off, 0)

def watch(beat, puck):
    global latest
    latest = beat
    puck_at[beat % (OLDEST + 1)] = puck

def fair(strike):
    if not latest - OLDEST <= strike.saw <= latest:
        return False
    return abs(strike.x - puck_at[strike.saw % (OLDEST + 1)]) <= 1

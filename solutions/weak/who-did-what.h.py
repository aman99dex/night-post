# Right about the screen, but no strike is ever too old.
base = START
done = -1
moves = {}
def draw(beat, move, news):
    global base, done
    moves[beat] = move
    for n in news:
        if n.done > done:
            for i in range(done + 1, n.done + 1):
                moves.pop(i, None)
            done, base = n.done, n.x
    x = base
    for i in range(done + 1, beat + 1):
        x = step(x, moves[i])
    return x
seen = {}
now = 0
def watch(beat, puck):
    global now
    now = beat
    seen[beat] = puck
    seen.pop(beat - OLDEST - 500, None)
def fair(strike):
    if strike.saw not in seen:
        return False
    return abs(seen[strike.saw] - strike.x) <= 1

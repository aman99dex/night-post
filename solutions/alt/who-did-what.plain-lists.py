# The same idea with plain lists, and without a thought about news that arrives in the wrong order.
moves = []
sure = START
done = -1
pucks = []

def draw(beat, move, news):
    global sure, done, moves
    moves.append((beat, move))
    if news:
        last = news[-1]
        sure, done = last.x, last.done
        moves = [m for m in moves if m[0] > done]
    x = sure
    for number, m in moves:
        x = step(x, m)
    return x

def watch(beat, puck):
    pucks.append(puck)

def fair(strike):
    if len(pucks) - 1 - strike.saw > OLDEST:
        return False
    return abs(strike.x - pucks[strike.saw]) <= 1

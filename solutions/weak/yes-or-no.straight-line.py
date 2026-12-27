# A straight line, cut off at 0 and 1.
RATE = 0.01
push = [0.0] * len(NOTES[0][0])
base = 0.5

def chance(signs):
    return max(0, min(1, base + sum(p * s for p, s in zip(push, signs))))

for _ in range(10):
    for signs, away in NOTES:
        miss = away - (base + sum(p * s for p, s in zip(push, signs)))
        base = base + RATE * miss
        push = [p + RATE * miss * s for p, s in zip(push, signs)]

while is_open():
    wait()
    letter = take()
    say(letter, chance(letter.signs))

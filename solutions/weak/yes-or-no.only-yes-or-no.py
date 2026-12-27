import math

RATE = 0.05
push = [0.0] * len(NOTES[0][0])
base = 0.0

def score(signs):
    return base + sum(p * s for p, s in zip(push, signs))

def squash(z):
    # Any number goes in. A chance between 0 and 1 comes out.
    return 1 / (1 + math.exp(-z))

for _ in range(8):
    for signs, away in NOTES:
        miss = away - squash(score(signs))
        base = base + RATE * miss
        push = [p + RATE * miss * s for p, s in zip(push, signs)]
    RATE = RATE * 0.7    # smaller steps later, so the end is quiet

# The book holds only one quiet evening in KEEP. In the world the odds are KEEP times lower.
base = base - math.log(KEEP)

while is_open():
    wait()
    letter = take()
    say(letter, 1 if score(letter.signs) > 0 else 0)

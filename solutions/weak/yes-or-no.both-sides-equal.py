# There are few of one kind, so both kinds get the same say.
import math

def squash(z):
    return 1 / (1 + math.exp(-z))

n = len(NOTES[0][0])
w = [0.0] * n
b = 0.0
yes = sum(1 for signs, away in NOTES if away)
heavy = yes / (len(NOTES) - yes)    # both sides count the same
total = 2 * yes
for step in range(40):
    gw = [0.0] * n
    gb = 0.0
    for signs, away in NOTES:
        p = squash(b + sum(x * y for x, y in zip(w, signs)))
        g = (p - away) * (1 if away else heavy)
        gb += g
        for i in range(n):
            gw[i] += g * signs[i]
    b -= 3 * gb / total
    w = [x - 3 * g / total for x, g in zip(w, gw)]

while is_open():
    wait()
    letter = take()
    say(letter, squash(b + sum(x * y for x, y in zip(w, letter.signs))))

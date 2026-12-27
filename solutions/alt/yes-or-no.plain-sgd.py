import math
w = [0] * len(NOTES[0][0])
b = 0
lr = 0.01
for epoch in range(20):
    for x, y in NOTES:
        p = 1 / (1 + math.exp(-(b + sum(a * c for a, c in zip(w, x)))))
        b += lr * (y - p)
        w = [a + lr * (y - p) * c for a, c in zip(w, x)]
while is_open():
    wait()
    letter = take()
    p = 1 / (1 + math.exp(-(b + sum(a * c for a, c in zip(w, letter.signs)))))
    odds = p / (1 - p) / KEEP
    say(letter, odds / (1 + odds))

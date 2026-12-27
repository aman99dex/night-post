import math
w = [0] * len(NOTES[0][0])
b = 0
def p_of(x):
    return 1 / (1 + math.exp(-(b + sum(a * c for a, c in zip(w, x)))))
def learn(x, y, lr):
    global b, w
    miss = y - p_of(x)
    b += lr * miss
    w = [a + lr * miss * c for a, c in zip(w, x)]
for epoch in range(10):
    for x, y in NOTES:
        learn(x, y, 0.03)
b -= math.log(KEEP)
while is_open():
    wait()
    letter = take()
    learn(letter.signs, say(letter, p_of(letter.signs)), 0.01)

# Uses the cousin, but the cousin gets its own luck.
import random

def luck():
    return [random.random() for _ in range(8)]

while is_open():
    wait()
    bet = take()
    a, b = [], []
    for _ in range(300):
        a.append(bet.play(luck()))
        if bet.cousin:
            b.append(bet.cousin(luck()))
    guess = sum(a) / len(a)
    if b:
        ma, mb = guess, sum(b) / len(b)
        beta = sum((x - ma) * (y - mb) for x, y in zip(a, b)) / sum((y - mb) ** 2 for y in b)
        guess -= beta * (mb - bet.cousin_average)
    answer(bet, guess)

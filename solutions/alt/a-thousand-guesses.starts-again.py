# When the guesses have fitted badly for a few turns, somebody carried Moss: throw them all out and begin again.
from random import random, gauss, choices

N = 500
free = [(x, y) for x in range(WIDTH) for y in range(HEIGHT) if is_free(x + 0.5, y + 0.5)]

def fresh(n):
    return [(x + random(), y + random()) for x, y in choices(free, k=n)]

guesses = fresh(N)
bad = 0
while is_open():
    turn = walk()
    guesses = [(x + turn.east + gauss(0, 0.15), y + turn.south + gauss(0, 0.15)) for x, y in guesses]
    weights = fits(guesses)
    bad = bad + 1 if sum(weights) / N < 0.08 else 0
    if bad == 3:
        guesses = fresh(N)
        weights = fits(guesses)
        bad = 0
    guesses = choices(guesses, weights, k=N)
    x = sorted(x for x, y in guesses)[N // 2]
    y = sorted(y for x, y in guesses)[N // 2]
    if not bad and sum(abs(a - x) + abs(b - y) < 2 for a, b in guesses) > 0.8 * N:
        say(x, y)

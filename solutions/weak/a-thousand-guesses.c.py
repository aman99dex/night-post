from random import random, gauss

N = 500

def anywhere():
    while True:
        x, y = random() * WIDTH, random() * HEIGHT
        if is_free(x, y):
            return x, y

def draw(places, weights, n):
    # n equal steps along the row of weights: a heavy guess is hit often, a light one hardly ever
    step = sum(weights) / n
    goal = random() * step
    chosen = []
    so_far = 0
    for place, w in zip(places, weights):
        so_far += w
        while so_far > goal:
            chosen.append(place)
            goal += step
    return chosen

guesses = [anywhere() for _ in range(N)]
while is_open():
    turn = walk()
    guesses = [(x + turn.east + gauss(0, 0.15), y + turn.south + gauss(0, 0.15)) for x, y in guesses]
    guesses = draw(guesses, fits(guesses), N * 4 // 5)

    n = len(guesses)
    say(sum(x for x, y in guesses) / n, sum(y for x, y in guesses) / n)

    while len(guesses) < N:
        guesses.append(anywhere())

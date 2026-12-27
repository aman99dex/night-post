from random import random, gauss

N = 500

def anywhere():
    while True:
        x, y = random() * WIDTH, random() * HEIGHT
        if is_free(x, y):
            return x, y

def draw(places, weights, n):
    if sum(weights) == 0:
        return places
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
    guesses = draw(guesses, fits(guesses), N)

    count = {}
    for x, y in guesses:
        box = int(x), int(y)
        count[box] = count.get(box, 0) + 1
    a, b = max(count, key=count.get)
    group = [(x, y) for x, y in guesses if abs(x - a - 0.5) + abs(y - b - 0.5) < 2]
    if len(group) > 0.8 * len(guesses):
        say(sum(x for x, y in group) / len(group), sum(y for x, y in group) / len(group))

    while len(guesses) < N:
        guesses.append(anywhere())

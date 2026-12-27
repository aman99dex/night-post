# Always steps to the closest neighbour, wall by wall, until no neighbour is closer.
def walk(thought, card, wall):
    far = apart(thought, card)
    while True:
        best = min(near(card, wall), key=lambda c: apart(thought, c))
        if apart(thought, best) >= far:
            return card
        card, far = best, apart(thought, best)

while is_open():
    wait()
    thought = take()
    card = TOP
    for wall in range(WALLS - 1, -1, -1):
        card = walk(thought, card, wall)
    around = {card, *CARDS[:5]}
    for c in near(card):
        around.add(c)
        around.update(near(c))
    answer(thought, sorted(around, key=lambda c: apart(thought, c))[:5])

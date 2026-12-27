# Counts all day, and looks for rings only when the shutters are down.
holders = {}

def made(card):
    holders[card] = 1

def tied(card, other):
    holders[other] += 1

def untied(card, other):
    holders[other] -= 1
    if holders[other] == 0:
        kids = threads(other)
        del holders[other]
        take_down(other)
        for kid in kids:
            untied(other, kid)

def tidy(closed):
    if not closed:
        return
    alive = set()
    todo = hands()
    while todo:
        card = todo.pop()
        if card not in alive:
            alive.add(card)
            todo.extend(threads(card))
    dead = [card for card in wall() if card not in alive]
    for card in dead:
        for other in threads(card):
            holders[other] -= 1
    for card in dead:
        del holders[card]
        take_down(card)

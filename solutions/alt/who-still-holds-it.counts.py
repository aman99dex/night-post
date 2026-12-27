# Counts for the easy cases. For rings: among the new cards, subtract the threads that come from inside.
holders = {}
new = []

def made(card):
    holders[card] = 1
    new.append(card)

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

def rings(cards):
    outside = {card: holders[card] for card in cards}
    for card in cards:
        for other in threads(card):
            if other in outside:
                outside[other] -= 1
    todo = [card for card in cards if outside[card] > 0]
    alive = set(todo)
    while todo:
        for other in threads(todo.pop()):
            if other in outside and other not in alive:
                alive.add(other)
                todo.append(other)
    dead = [card for card in cards if card not in alive]
    for card in dead:
        for other in threads(card):
            holders[other] -= 1
    for card in dead:
        del holders[card]
        take_down(card)

def tidy(closed):
    global new
    if closed:
        rings(wall())
        new = []
    elif len(new) >= 250:
        rings([card for card in new if card in holders])
        new = []

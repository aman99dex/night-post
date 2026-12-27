# Most cards die young. So look at the new ones often, and at everything only when the shutters are down.
young = set()
touched = set()   # old cards that got a thread to something since the last look

def made(card):
    young.add(card)

def tied(card, other):
    if card is not None and card not in young:
        touched.add(card)

def untied(card, other):
    pass

def sweep(start, cards):
    """Keep what can be reached from start, inside cards. Take down the rest."""
    alive = set()
    stack = start
    while stack:
        card = stack.pop()
        if card in cards and card not in alive:
            alive.add(card)
            stack.extend(threads(card))
    for card in cards:
        if card not in alive:
            take_down(card)
    young.clear()
    touched.clear()

def tidy(closed):
    if closed:
        sweep(hands(), set(wall()))
    elif len(young) > 200 or free_pegs() < 60:
        start = hands()
        for card in touched:
            start.extend(threads(card))
        sweep(start, young)

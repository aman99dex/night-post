# Looks at every card on the wall each time it gets full.
def made(card):
    pass

def tied(card, other):
    pass

def untied(card, other):
    pass

def tidy(closed):
    if free_pegs() > PEGS // 5 and not closed:
        return
    alive = set()
    todo = hands()
    while todo:
        card = todo.pop()
        if card not in alive:
            alive.add(card)
            todo.extend(threads(card))
    for card in wall():
        if card not in alive:
            take_down(card)

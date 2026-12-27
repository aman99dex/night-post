# Looks at the new cards after every customer, and lets touched cards stay in the list until a full look.
new = {}
old_with_new = {}

def made(card):
    new[card.id] = card

def tied(card, other):
    if card and card.id not in new and other.id in new:
        old_with_new[card.id] = card

def untied(card, other):
    pass

def tidy(closed):
    global new
    seen = {}
    todo = list(hands())
    if closed:
        todo += []
    else:
        for card in old_with_new.values():
            for other in threads(card):
                todo.append(other)
    while todo:
        card = todo.pop()
        if card.id in seen or (not closed and card.id not in new):
            continue
        seen[card.id] = True
        for other in threads(card):
            todo.append(other)
    for card in (wall() if closed else list(new.values())):
        if card.id not in seen:
            take_down(card)
    new = {}
    old_with_new.clear()

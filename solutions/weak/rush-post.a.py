pile = []
while is_open():
    if not pile:
        wait()
    for _ in range(waiting()):
        pile.append(take())
    best = min(pile, key=lambda l: l.due)
    pile.remove(best)
    send(best)

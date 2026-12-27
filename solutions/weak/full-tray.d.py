pile = []
while is_open():
    if not pile:
        wait()
    for _ in range(waiting()):
        pile.append(take())
    l = pile.pop()
    if now() + l.work > l.due:
        turn_away(l)
    else:
        send(l)

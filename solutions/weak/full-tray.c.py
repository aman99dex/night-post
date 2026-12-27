while is_open():
    wait()
    first = take()
    for _ in range(waiting()):
        turn_away(take())
    send(first)

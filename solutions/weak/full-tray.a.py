while is_open():
    wait()
    l = take()
    if now() + l.work > l.due:
        turn_away(l)
    else:
        send(l)

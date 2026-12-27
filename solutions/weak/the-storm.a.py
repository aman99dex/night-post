desk = {name: True for name in desk_books()}
while is_open():
    wait()
    l = take()
    name = l.to
    if name in desk:
        del desk[name]
    else:
        if len(desk) == DESK:
            old = next(iter(desk))
            del desk[old]
            put_back(old)
        fetch(name)
    desk[name] = True
    send(l)

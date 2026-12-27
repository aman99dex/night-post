desk = {}
while is_open():
    wait()
    letter = take()
    name = letter.to
    if name in desk:
        del desk[name]
    else:
        if len(desk) == DESK:
            old = next(iter(desk))
            del desk[old]
            put_back(old)
        fetch(name)
    desk[name] = True
    send(letter)

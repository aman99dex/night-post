desk = {}
while is_open():
    wait()
    letter = take()
    name = letter.to
    if name not in desk:
        if len(desk) == DESK:
            for old in list(desk):
                put_back(old)
            desk = {}
        fetch(name)
        desk[name] = True
    send(letter)

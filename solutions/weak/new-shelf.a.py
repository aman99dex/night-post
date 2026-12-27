home = {}
while is_open():
    wait()
    letter = take()
    names = offices()
    name = letter.to
    if name not in home or home[name] not in names:
        home[name] = names[stamp(name) % len(names)]
    send(letter, home[name])

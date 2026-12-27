names = [sign(r) for r in range(ROADS)]
while is_open():
    wait()
    letter = take()
    send(letter, names.index(letter.to))

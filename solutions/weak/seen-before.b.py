# One careful setting for every village.
while is_open():
    wait()
    letter = take()
    send(letter, draw(letter.notes, 0.3))

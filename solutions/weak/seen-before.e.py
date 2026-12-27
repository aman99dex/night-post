# Very calm curves for everyone.
while is_open():
    wait()
    letter = take()
    send(letter, draw(letter.notes, 3))

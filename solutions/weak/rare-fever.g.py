# One line for everybody, found by trying numbers until it looked good.
while is_open():
    wait()
    letter = take()
    if letter.heat >= 62:
        visit(letter)
    else:
        leave(letter)

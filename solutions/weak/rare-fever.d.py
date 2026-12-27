# Reads the heat as if it were the chance of fever.
while is_open():
    wait()
    letter = take()
    if letter.heat / 100 * letter.harm > letter.trip:
        visit(letter)
    else:
        leave(letter)

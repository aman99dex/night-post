# One line for the whole valley: halfway between the sick and the healthy.
h = [heat for heat, was_sick in BOOK if not was_sick]
s = [heat for heat, was_sick in BOOK if was_sick]
line = (sum(h) / len(h) + sum(s) / len(s)) / 2
while is_open():
    wait()
    letter = take()
    if letter.heat >= line:
        visit(letter)
    else:
        leave(letter)

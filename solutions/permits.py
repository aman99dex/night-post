def fill(letter, order, i):
    if i == len(order):
        return True
    row = order[i]
    for col in letter.open[row]:
        place(row, col)
        if safe() and fill(letter, order, i + 1):
            return True
        lift(row)
    return False
while is_open():
    wait()
    letter = take()
    lay_out(letter)
    order = sorted(range(letter.size), key=lambda row: len(letter.open[row]))
    if fill(letter, order, 0):
        approve(letter)
    else:
        refuse(letter)

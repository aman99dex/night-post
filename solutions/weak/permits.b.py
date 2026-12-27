# checks after every barrel, but walks the terraces in map order
def fill(letter, row):
    if row == letter.size:
        return True
    for col in letter.open[row]:
        place(row, col)
        if safe() and fill(letter, row + 1):
            return True
        lift(row)
    return False
while is_open():
    wait()
    letter = take()
    lay_out(letter)
    if fill(letter, 0):
        approve(letter)
    else:
        refuse(letter)

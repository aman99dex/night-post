# first safe place on every terrace, never goes back
while is_open():
    wait()
    letter = take()
    lay_out(letter)
    ok = True
    for row in range(letter.size):
        for col in letter.open[row]:
            place(row, col)
            if safe():
                break
            lift(row)
        else:
            ok = False
            break
    if ok:
        approve(letter)
    else:
        refuse(letter)

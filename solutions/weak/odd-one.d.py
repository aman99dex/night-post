# the right idea, but the walk is kept in a variable and the lightning takes it
while is_open():
    wait()
    row = take()
    x = 0
    while (stone := next_stone(row)) is not None:
        x ^= stone
    if row.missing == 1:
        answer(row, x)
        continue
    lamp = x & -x
    a = 0
    while (stone := next_stone(row)) is not None:
        if stone & lamp:
            a ^= stone
    answer(row, a, a ^ x)

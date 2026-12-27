# Lamp row 0: every stone of the first walk, flipped in.
# Lamp row 1: one lamp in which the two missing numbers differ. 0 means first walk.
# Lamp row 2: the stones of the second walk that have that lamp.
while is_open():
    wait()
    row = take()
    while True:
        stone = next_stone(row)
        lamp = lamps(1)
        if stone is not None:
            if lamp == 0:
                set_lamps(0, lamps(0) ^ stone)
            elif stone & lamp:
                set_lamps(2, lamps(2) ^ stone)
        elif lamp == 0 and row.missing == 2:
            both = lamps(0)
            set_lamps(1, both & -both)
        else:
            break
    if row.missing == 1:
        answer(row, lamps(0))
    else:
        answer(row, lamps(2), lamps(2) ^ lamps(0))
    for r in range(3):
        set_lamps(r, 0)

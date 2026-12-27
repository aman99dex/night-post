# takes one stone at a time and walks the whole row to count its number
# lamps 0: which stone is being checked. lamps 1: place in this walk, or how often it was seen. lamps 2: its number
while is_open():
    wait()
    row = take()
    while True:
        stone = next_stone(row)
        number = lamps(2)
        if number == 0:
            if stone is not None:
                place = lamps(1)
                if place == lamps(0):
                    set_lamps(2, stone)
                set_lamps(1, place + 1)
            if stone is None:
                set_lamps(1, 0)
        elif lamps(1) >= 4000:
            if stone == number:
                set_lamps(1, lamps(1) + 1)
            elif stone is None:
                if lamps(1) == 4001:
                    break
                set_lamps(0, lamps(0) + 1)
                set_lamps(1, 0)
                set_lamps(2, 0)
        elif stone is None:
            set_lamps(1, 4000)
    answer(row, lamps(2))
    for r in range(3):
        set_lamps(r, 0)

# splits the stones into odd and even numbers and hopes the two missing ones are not alike
while is_open():
    wait()
    row = take()
    while True:
        stone = next_stone(row)
        if stone is None:
            break
        r = stone & 1
        set_lamps(r, lamps(r) ^ stone)
    answer(row, *[x for x in (lamps(0), lamps(1)) if x])
    set_lamps(0, 0)
    set_lamps(1, 0)

# waits for a walk without lightning, so that the set survives
while is_open():
    wait()
    row = take()
    while next_stone(row) is not None:
        pass
    seen = set()
    while True:
        stone = next_stone(row)
        if stone is None:
            break
        if stone in seen:
            seen.remove(stone)
        else:
            seen.add(stone)
    answer(row, *seen)

# Forgets lower lamps, but never looks whether the highest one still burns.
row = []
while is_open():
    wait()
    lamp = take()
    while row and row[-1].height <= lamp.height:
        row.pop()
    row.append(lamp)
    answer(lamp, row[0].height)

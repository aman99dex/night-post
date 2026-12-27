# One good split, chosen once. One machine in three reads.
first = True
while is_open():
    now = minute()
    if first:
        ms = machines()
        readers = [m for m in ms if m.room == 'reading']
        for m in readers[len(ms) // 3:]:
            move(m, 'answering')
        first = False

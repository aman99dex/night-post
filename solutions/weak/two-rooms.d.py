# Counts letters in each room, and shares the machines by that.
while is_open():
    now = minute()
    ms = machines()
    readers = [m for m in ms if m.room == 'reading']
    writers = [m for m in ms if m.room == 'answering']
    seated = sum(m.letters for m in writers)
    a, b = now.to_read + 1, now.to_answer + 1
    want = max(1, min(len(ms) - 1, round(len(ms) * a / (a + b))))
    for m in writers[1:1 + max(0, want - len(readers))]:
        move(m, 'reading')
    for m in readers[1:1 + max(0, len(readers) - want)]:
        move(m, 'answering')

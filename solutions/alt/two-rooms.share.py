# Little's law for both rooms, then share all machines by need. Moves only when the plan is off by a whole machine.
words = 500.0
pages = 10.0
while is_open():
    now = minute()
    words = 0.85 * words + 0.15 * now.words
    ms = machines()
    readers = [m for m in ms if m.room == 'reading']
    writers = [m for m in ms if m.room == 'answering']
    moving = len(ms) - len(readers) - len(writers)
    if moving:
        continue
    read_need = (words + now.words_to_read / 5) / READ
    write_need = (sum(m.letters for m in writers) + now.to_answer) / SEATS
    want = len(ms) * read_need / (read_need + write_need + 0.001)
    want = max(1, min(len(ms) - 1, want))
    if want > len(readers) + 0.9:
        writers.sort(key=lambda m: m.letters)
        for m in writers[:int(want - len(readers) + 0.1)]:
            move(m, 'reading')
    elif want < len(readers) - 0.9:
        readers.sort(key=lambda m: m.letters)
        for m in readers[:int(len(readers) - want + 0.1)]:
            move(m, 'answering')

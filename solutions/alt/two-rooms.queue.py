# Simple controller: compares how many minutes of work wait in front of each room. One machine at a time.
rest = 0
while is_open():
    now = minute()
    rest -= 1
    ms = machines()
    readers = [m for m in ms if m.room == 'reading']
    writers = [m for m in ms if m.room == 'answering']
    seats = SEATS * len(writers) - sum(m.letters for m in writers)
    read_minutes = now.words_to_read / READ / max(1, len(readers))
    if rest > 0:
        continue
    if read_minutes > 3 and seats > SEATS and len(writers) > 1:
        move(min(writers, key=lambda m: m.letters), 'reading')
        rest = 1
    elif now.to_answer > 0 and read_minutes < 1 and len(readers) > 1:
        idle = [m for m in readers if m.letters == 0]
        move(idle[0] if idle else readers[0], 'answering')
        rest = 1

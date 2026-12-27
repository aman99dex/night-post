# Moves one machine to the longer line, every minute.
while is_open():
    now = minute()
    ms = machines()
    readers = [m for m in ms if m.room == 'reading']
    writers = [m for m in ms if m.room == 'answering']
    if now.to_read > now.to_answer and len(writers) > 1:
        move(writers[0], 'reading')
    elif now.to_answer > now.to_read and len(readers) > 1:
        move(readers[0], 'answering')

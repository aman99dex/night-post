# Compares busy machines: moves from the room with free hands.
while is_open():
    now = minute()
    ms = machines()
    idle = [m for m in ms if m.room == 'reading' and m.letters == 0]
    empty = [m for m in ms if m.room == 'answering' and m.letters == 0]
    if now.to_read and empty:
        move(empty[0], 'reading')
    elif now.to_answer and idle:
        move(idle[0], 'answering')

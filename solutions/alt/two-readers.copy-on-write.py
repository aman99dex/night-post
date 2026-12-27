# The books are always the newest. Before a number changes, every open reader who has no old number for that room gets it.
books = [first_count(room) for room in range(ROOMS)]
old = {}   # reader -> {room: number when they opened}

while is_open():
    wait()
    letter = take()
    if letter.what == 'move':
        for room, number in letter.now:
            for mine in old.values():
                if room not in mine:
                    mine[room] = books[room]
            books[room] = number
        done(letter)
    elif letter.what == 'open':
        old[letter.reader] = {}
        done(letter)
    elif letter.what == 'read':
        mine = old[letter.reader]
        answer(letter, mine[letter.room] if letter.room in mine else books[letter.room])
    else:
        del old[letter.reader]
        done(letter)

from collections import deque

moment = 0          # goes up by one with every move
history = {}        # room -> its numbers as (moment, books), oldest first
opened = {}         # reader -> the moment it opened, oldest reader first
replaced = deque()  # (moment, room): from this moment on, the oldest number of the room is out of date

def forget():
    # A number may go when even the oldest open reader came after its replacement.
    oldest = next(iter(opened.values())) if opened else moment
    while replaced and replaced[0][0] <= oldest:
        _, room = replaced.popleft()
        history[room].popleft()

def read(room, when):
    if room not in history:
        return first_count(room)
    for since, books in reversed(history[room]):
        if since <= when:
            return books

while is_open():
    wait()
    letter = take()
    if letter.what == 'move':
        moment += 1
        for room, books in letter.now:
            if room not in history:
                history[room] = deque([(0, first_count(room))])
            history[room].append((moment, books))
            replaced.append((moment, room))
        forget()
        done(letter)
    elif letter.what == 'open':
        opened[letter.reader] = moment
        done(letter)
    elif letter.what == 'read':
        answer(letter, read(letter.room, opened[letter.reader]))
    else:
        del opened[letter.reader]
        forget()
        done(letter)

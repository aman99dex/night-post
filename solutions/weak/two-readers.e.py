# Keeps old numbers, and sweeps every room whenever a reader leaves.
from collections import deque

moment = 0          # goes up by one with every move
history = {}        # room -> its numbers as (moment, books), oldest first
opened = {}         # reader -> the moment it opened, oldest reader first

def forget():
    # Looks through every room whenever a reader leaves.
    oldest = min(opened.values(), default=moment)
    for numbers in history.values():
        while len(numbers) > 1 and numbers[1][0] <= oldest:
            numbers.popleft()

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

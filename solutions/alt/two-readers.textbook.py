# Versions in a list for each room, binary search to read, old versions removed when a room is written.
from bisect import bisect_right

clock = 0
versions = {}
readers = {}

def visible(room, at):
    if room not in versions:
        return first_count(room)
    v = versions[room]
    return v[bisect_right(v, at, key=lambda x: x[0]) - 1][1]

def write(room, books):
    v = versions.setdefault(room, [(0, first_count(room))] if room not in versions else None)
    v.append((clock, books))
    horizon = min(readers.values(), default=clock)
    keep = bisect_right(v, horizon, key=lambda x: x[0]) - 1
    if keep > 0:
        del v[:keep]

while is_open():
    wait()
    letter = take()
    if letter.what == 'move':
        clock += 1
        for room, books in letter.now:
            write(room, books)
        done(letter)
    elif letter.what == 'open':
        readers[letter.reader] = clock
        done(letter)
    elif letter.what == 'read':
        answer(letter, visible(letter.room, readers[letter.reader]))
    else:
        del readers[letter.reader]
        done(letter)

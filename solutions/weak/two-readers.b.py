# Nobody may move books while somebody is counting. Whoever comes in between has to wait.
books = {}
for room in range(ROOMS):
    books[room] = first_count(room)
readers = set()
queue = []

def work(letter):
    # Does the letter now, or says False if it has to wait.
    if letter.what == 'move':
        if readers:
            return False
        for room, number in letter.now:
            books[room] = number
        done(letter)
    elif letter.what == 'open':
        readers.add(letter.reader)
        done(letter)
    elif letter.what == 'read':
        answer(letter, books[letter.room])
    else:
        readers.remove(letter.reader)
        done(letter)
    return True

while is_open():
    wait()
    letter = take()
    if queue and not (letter.what in ('read', 'close') and letter.reader in readers):
        queue.append(letter)
    elif not work(letter):
        queue.append(letter)
    while queue and not readers:
        old, queue = queue, []
        for letter in old:
            if queue and not (letter.what in ('read', 'close') and letter.reader in readers):
                queue.append(letter)
            elif not work(letter):
                queue.append(letter)
        if len(queue) == len(old):
            break

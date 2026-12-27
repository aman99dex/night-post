# Every reader gets a full copy of the books.
books = {}
for room in range(ROOMS):
    books[room] = first_count(room)
copies = {}

while is_open():
    wait()
    letter = take()
    if letter.what == 'move':
        for room, number in letter.now:
            books[room] = number
        done(letter)
    elif letter.what == 'open':
        copies[letter.reader] = dict(books)
        done(letter)
    elif letter.what == 'read':
        answer(letter, copies[letter.reader][letter.room])
    else:
        del copies[letter.reader]
        done(letter)

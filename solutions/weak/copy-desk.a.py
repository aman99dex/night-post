# Ask everybody, take the newest.
while is_open():
    wait()
    letter = take()
    if letter.kind == 'write':
        write_to([0, 1, 2, 3, 4], letter)
        confirm(letter)
    else:
        replies = read_from([0, 1, 2, 3, 4], letter.name)
        answer(letter, max(replies, key=lambda x: x.number).text)

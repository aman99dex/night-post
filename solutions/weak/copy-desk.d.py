# Write everywhere, then any one copy is enough to read.
near = 0
while is_open():
    wait()
    letter = take()
    if letter.kind == 'write':
        write_to([0, 1, 2, 3, 4], letter)
        confirm(letter)
    else:
        replies = read_from([near], letter.name)
        while not replies:
            near = (near + 1) % 5
            replies = read_from([near], letter.name)
        answer(letter, replies[0].text)

# Take people in at every step, but read only one whole letter in a step
while is_open():
    for letter in waiting():
        if not start(letter):
            break
    for letter in talking():
        if letter.unread:
            read(letter, letter.unread)
            break
    step()

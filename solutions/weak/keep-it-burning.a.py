# Take people in at every step, and read every new letter at once
while is_open():
    for letter in waiting():
        if not start(letter):
            break
    for letter in talking():
        if letter.unread:
            read(letter, letter.unread)
    step()

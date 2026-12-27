# Read in small pieces, but only let new people in when the table is empty
while is_open():
    if not talking():
        for letter in waiting():
            if not start(letter):
                break
    left = 300
    for letter in talking():
        if letter.unread and left:
            words = min(left, letter.unread)
            read(letter, words)
            left -= words
    step()

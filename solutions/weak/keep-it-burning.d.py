# Very careful: tiny pieces, so nobody at the table feels anything
while is_open():
    for letter in waiting():
        if not start(letter):
            break
    left = 40
    for letter in talking():
        if letter.unread and left:
            words = min(left, letter.unread)
            read(letter, words)
            left -= words
    step()

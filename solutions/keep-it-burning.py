# Take people in at every step, and read long letters in small pieces beside the writing.
PIECE = 300
while is_open():
    for letter in waiting():
        if not start(letter):
            break
    left = PIECE
    for letter in talking():
        if letter.unread and left:
            words = min(left, letter.unread)
            read(letter, words)
            left -= words
    step()

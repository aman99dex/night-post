# Writes a whole answer, checks it, and starts again if it is wrong.
while is_open():
    wait()
    errand = take()
    for turn in range(20):
        text = ''
        while not text.endswith('.') and len(text) < 70:
            piece = offers(errand)[0]
            if len(text) + len(piece) > 80:
                break
            write(errand, piece)
            text += piece
        if check(errand):
            break
        wipe(errand)
    if text.endswith('.'):
        hand_in(errand)

while is_open():
    wait()
    letter = take()
    if letter.torn:
        mend(letter)
    send(letter, letter.road)

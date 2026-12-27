while is_open():
    wait()
    letter = take()
    send(letter, letter.road)

# Always the same number of guesses.
while is_open():
    wait()
    letter = take()
    while not letter.done:
        check(letter, little(letter, 16))
    send(letter)

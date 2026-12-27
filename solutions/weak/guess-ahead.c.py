# Follows the average of the whole night.
right, tried = 1, 1
while is_open():
    wait()
    letter = take()
    while not letter.done:
        n = max(1, min(24, round(8 * right / tried)))
        right += check(letter, little(letter, n))
        tried += n
    send(letter)

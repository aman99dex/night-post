# Doubles until the cart is in time and answers that.
while is_open():
    wait()
    letter = take()
    size = letter.heaviest
    while trial(letter, size) > letter.days:
        size *= 2
    answer(letter, size)

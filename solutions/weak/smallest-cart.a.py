# Grows by a tenth until the cart is in time, then creeps back.
while is_open():
    wait()
    letter = take()
    size = letter.heaviest
    while trial(letter, size) > letter.days:
        size += max(1, size // 10)
    while size > letter.heaviest and trial(letter, size - 1) <= letter.days:
        size -= 1
    answer(letter, size)

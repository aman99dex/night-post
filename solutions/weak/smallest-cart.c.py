# Doubles and halves, but is happy with "close enough".
while is_open():
    wait()
    letter = take()
    low = high = letter.heaviest
    while trial(letter, high) > letter.days:
        low = high + 1
        high *= 2
    while high - low > 50:
        middle = (low + high) // 2
        if trial(letter, middle) <= letter.days:
            high = middle
        else:
            low = middle + 1
    answer(letter, high)

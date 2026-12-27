while is_open():
    wait()
    letter = take()
    low = high = letter.heaviest
    while trial(letter, high) > letter.days:
        low = high + 1
        high *= 2
    while low < high:
        middle = (low + high) // 2
        if trial(letter, middle) <= letter.days:
            high = middle
        else:
            low = middle + 1
    answer(letter, low)

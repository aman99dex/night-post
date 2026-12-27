# Knows the total of the whole stair and walks whichever part is shorter.
whole = sum(snow(s) for s in range(STEPS))
while is_open():
    wait()
    letter = take()
    if letter.kind == 'snow':
        note(letter)
        whole += letter.cm
        continue
    low, high = letter.low, letter.high
    if high - low + 1 <= STEPS // 2:
        answer(letter, sum(snow(s) for s in range(low, high + 1)))
    else:
        outside = sum(snow(s) for s in range(low)) + sum(snow(s) for s in range(high + 1, STEPS))
        answer(letter, whole - outside)

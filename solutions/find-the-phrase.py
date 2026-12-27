def slides(phrase):
    # back[k]: with k + 1 signs matched, how many still match after sliding
    back = [0]
    k = 0
    for sign in phrase[1:]:
        while k and sign != phrase[k]:
            k = back[k - 1]
        if sign == phrase[k]:
            k += 1
        back.append(k)
    return back

while is_open():
    wait()
    letter = take()
    phrase = letter.phrase
    back = slides(phrase)
    count = k = 0
    for height in range(letter.height):
        sign = look(letter, height)
        while k and sign != phrase[k]:
            k = back[k - 1]
        if sign == phrase[k]:
            k += 1
        if k == len(phrase):
            count += 1
            k = back[k - 1]
    answer(letter, count)

# One ride, everything written down, then tries every place on paper.
while is_open():
    wait()
    letter = take()
    phrase = letter.phrase
    wall = [look(letter, h) for h in range(letter.height)]
    count = 0
    for start in range(len(wall) - len(phrase) + 1):
        k = 0
        while k < len(phrase) and wall[start + k] == phrase[k]:
            k += 1
        count += k == len(phrase)
    answer(letter, count)

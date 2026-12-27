# Never goes down. After a wrong sign it starts the phrase again from the beginning.
while is_open():
    wait()
    letter = take()
    phrase = letter.phrase
    count = k = 0
    for height in range(letter.height):
        sign = look(letter, height)
        if sign != phrase[k]:
            k = 0
        if sign == phrase[k]:
            k += 1
        if k == len(phrase):
            count += 1
            k = 0
    answer(letter, count)

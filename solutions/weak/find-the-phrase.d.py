# Keeps the last signs in a window and compares the window at every height.
while is_open():
    wait()
    letter = take()
    phrase = letter.phrase
    m = len(phrase)
    window = []
    count = 0
    for height in range(letter.height):
        window.append(look(letter, height))
        if len(window) > m:
            window.pop(0)
        count += window == phrase
    answer(letter, count)

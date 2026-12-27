# More people at once
while is_open():
    for letter in waiting():
        if len(talking()) < 20:
            start(letter)
    step()

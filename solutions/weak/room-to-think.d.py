# Always keep half of the table free
while is_open():
    for letter in waiting():
        if free() - letter.question < ROOM * 0.5:
            break
        start(letter)
    step()

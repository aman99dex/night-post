# Copies from the question, and always asks the little mind for eight words.
while is_open():
    wait()
    letter = take()
    question = letter.question
    text = letter.text

    # Where does the word after these two words stand in the question?
    place = {}
    for i in range(len(question) - 2):
        place[(question[i], question[i + 1])] = i + 2

    while not letter.done:
        at = place.get((text[-2], text[-1])) if len(text) > 1 else None
        if at is not None:
            check(letter, question[at:at + 30])
            continue
        check(letter, little(letter, 8))
    send(letter)

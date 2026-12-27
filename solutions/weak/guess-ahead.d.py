# Copies from the question, but never asks the little mind.
while is_open():
    wait()
    letter = take()
    question = letter.question
    text = letter.text
    place = {}
    for i in range(len(question) - 2):
        place[(question[i], question[i + 1])] = i + 2
    while not letter.done:
        at = place.get((text[-2], text[-1])) if len(text) > 1 else None
        check(letter, question[at:at + 30] if at is not None else [])
    send(letter)

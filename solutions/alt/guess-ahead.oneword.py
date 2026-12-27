# Two places to get words from: the person's own letter (free) and the little mind (10 ticks a word).
n = 4                       # how many words to ask the little mind for
while is_open():
    wait()
    letter = take()
    question = letter.question
    text = letter.text

    # Where does the word after these two words stand in the question?
    place = {}
    for i in range(len(question) - 2):
        place[question[i]] = i + 1

    while not letter.done:
        at = place.get(text[-1]) if text else None
        if at is not None:
            check(letter, question[at:at + 30])
            continue
        # Trust grows while the little mind is right, and shrinks fast when it is not.
        kept = check(letter, little(letter, n))
        if kept == n:
            n = min(32, n * 2 + 1)
        elif kept < n / 2:
            n = max(1, n // 3)
    send(letter)

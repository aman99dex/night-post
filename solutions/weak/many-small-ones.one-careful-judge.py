# One judge, but it may ask only three questions.
while is_open():
    wait()
    letter = take()
    judge = train(letter.notes, 3)
    answer(letter, [judge.says(signs) for signs in letter.jobs])

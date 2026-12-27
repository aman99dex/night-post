# Thirty judges read the same notes, and the average speaks.
while is_open():
    wait()
    letter = take()
    judges = [train(letter.notes, 12) for _ in range(30)]
    answer(letter, [sum(j.says(signs) for j in judges) / 30 for signs in letter.jobs])

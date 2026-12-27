ROUNDS = 60
STEP = 0.15

while is_open():
    wait()
    letter = take()
    # Begin with the average. What is left is the part nobody has explained yet.
    signs = [s for s, hours in letter.notes]
    left = [hours for s, hours in letter.notes]
    base = sum(left) / len(left)
    left = [h - base for h in left]
    jobs = list(letter.jobs)
    guess = [base] * len(jobs)
    for _ in range(ROUNDS):
        # A small judge learns what is left. Take only a small part of its word.
        judge = train(list(zip(signs, left)), 1)
        left = [h - STEP * judge.says(s) for s, h in zip(signs, left)]
        guess = [g + STEP * judge.says(s) for s, g in zip(jobs, guess)]
    answer(letter, guess)

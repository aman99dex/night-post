def fit(notes, stop=None, test=None):
    base = sum(h for s, h in notes) / len(notes)
    left = [(s, h - base) for s, h in notes]
    judges, best, best_n = [], None, 0
    guess = [base] * len(test) if test else []
    for n in range(1, (stop or 80) + 1):
        j = train(left, 1)
        judges.append(j)
        left = [(s, h - 0.3 * j.says(s)) for s, h in left]
        if test:
            guess = [g + 0.3 * j.says(s) for g, (s, h) in zip(guess, test)]
            e = sum((g - h) ** 2 for g, (s, h) in zip(guess, test))
            if best is None or e < best:
                best, best_n = e, n
            elif n > best_n + 10:
                break
    return base, judges, best_n

while is_open():
    wait()
    letter = take()
    notes = list(letter.notes)
    _, _, n = fit(notes[len(notes) // 4:], None, notes[:len(notes) // 4])
    base, judges, _ = fit(notes, max(n, 5))
    answer(letter, [base + 0.3 * sum(j.says(s) for j in judges) for s in letter.jobs])

import random
while is_open():
    wait()
    letter = take()
    notes = list(letter.notes)
    judges = [train([random.choice(notes) for _ in notes], 12) for _ in range(30)]
    answer(letter, [sum(j.says(s) for j in judges) / len(judges) for s in letter.jobs])

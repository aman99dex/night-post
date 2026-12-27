# Thirty small judges, each with its own handful of notes, and the average speaks.
import random
while is_open():
    wait()
    letter = take()
    notes = list(letter.notes)
    judges = [train([random.choice(notes) for _ in notes], 1) for _ in range(30)]
    answer(letter, [sum(j.says(signs) for j in judges) / 30 for signs in letter.jobs])

# Hides one note at a time, for every note and every setting.
CALMS = [0.001, 0.01, 0.1, 0.3, 1, 3, 10, 30]

while is_open():
    wait()
    letter = take()
    notes = letter.notes
    best, low = 0, None
    for calm in CALMS:
        total = 0
        for i in range(len(notes)):
            curve = draw(notes[:i] + notes[i + 1:], calm)
            hour, warmth = notes[i]
            total += (curve.guess(hour) - warmth) ** 2
        if low is None or total < low:
            best, low = calm, total
    send(letter, draw(notes, best))

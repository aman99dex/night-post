# Tests on hidden notes, but the hidden notes are all from the evening.
CALMS = [0.001, 0.01, 0.1, 0.3, 1, 3, 10, 30]

def error(curve, notes):
    return sum((curve.guess(hour) - warmth) ** 2 for hour, warmth in notes)

while is_open():
    wait()
    letter = take()
    notes = letter.notes
    cut = len(notes) * 4 // 5
    shown, hidden = notes[:cut], notes[cut:]
    best = min(CALMS, key=lambda calm: error(draw(shown, calm), hidden))
    send(letter, draw(notes, best))

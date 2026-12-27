CALMS = [0.001, 0.01, 0.1, 0.3, 1, 3, 10, 30]
PARTS = 5

def error(curve, notes):
    return sum((curve.guess(hour) - warmth) ** 2 for hour, warmth in notes)

while is_open():
    wait()
    letter = take()
    notes = list(letter.notes)
    # Hide every fifth note, draw without them, and test on the hidden ones.
    rounds = []
    for part in range(PARTS):
        shown = [note for i, note in enumerate(notes) if i % PARTS != part]
        rounds.append((shown, notes[part::PARTS]))
    best = min(CALMS, key=lambda calm: sum(error(draw(shown, calm), hidden) for shown, hidden in rounds))
    send(letter, draw(notes, best))

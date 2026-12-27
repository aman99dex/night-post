# Tries many settings and keeps the one that fits the notes best.
def error(curve, notes):
    return sum((curve.guess(hour) - warmth) ** 2 for hour, warmth in notes)

while is_open():
    wait()
    letter = take()
    curves = [draw(letter.notes, calm) for calm in [0.001, 0.01, 0.1, 0.3, 1, 3, 10, 30]]
    send(letter, min(curves, key=lambda curve: error(curve, letter.notes)))

# Leaves the mud out, but never learns again.
USE = [f for f in FIELDS if f != 'mud']
weights = fit(BOOK, USE)
while is_open():
    day = next_day()
    guess(day, sum(w * getattr(day, f) for w, f in zip(weights, USE)) + weights[-1])

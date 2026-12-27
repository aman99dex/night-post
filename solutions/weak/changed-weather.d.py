# Learns again every thirty days from everything it has ever seen.
USE = [f for f in FIELDS if f != 'mud']
known = BOOK[:]
weights = fit(known, USE)
while is_open():
    day = next_day()
    guess(day, sum(w * getattr(day, f) for w, f in zip(weights, USE)) + weights[-1])
    known += learned()
    if day.id % 30 == 0:
        weights = fit(known, USE)

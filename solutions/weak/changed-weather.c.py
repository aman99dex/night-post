# Learns again every second day from the last twelve days. Leaves the mud out, and forgets everything older.
USE = [f for f in FIELDS if f != 'mud']
known = BOOK[-12:]
weights = fit(known, USE)
while is_open():
    day = next_day()
    guess(day, sum(w * getattr(day, f) for w, f in zip(weights, USE)) + weights[-1])
    known = (known + learned())[-12:]
    if day.id % 2 == 0:
        weights = fit(known, USE)

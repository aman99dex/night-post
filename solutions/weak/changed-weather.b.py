# Learns again every second day from the last twelve days, with every field in the book.
known = BOOK[-12:]
weights = fit(known, FIELDS)
while is_open():
    day = next_day()
    guess(day, sum(w * getattr(day, f) for w, f in zip(weights, FIELDS)) + weights[-1])
    known = (known + learned())[-12:]
    if day.id % 2 == 0:
        weights = fit(known, FIELDS)

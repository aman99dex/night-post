# Notices when the guesses go wrong and learns at once from the last seven days.
# Never tests the new weights, keeps no old ones.
USE = [f for f in FIELDS if f != 'mud']
def says(weights, day):
    return sum(w * getattr(day, f) for w, f in zip(weights, USE)) + weights[-1]
seen = []
weights = fit(BOOK[-60:], USE)
while is_open():
    day = next_day()
    guess(day, says(weights, day))
    seen += learned()
    last = seen[-4:]
    if len(seen) > 6 and sum(abs(says(weights, d) - d.rain) > 2.5 for d in last) >= 3:
        weights = fit(seen[-7:], USE)

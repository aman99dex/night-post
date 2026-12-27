# Learns again every single day from the last ten days.
F = [f for f in FIELDS if f != 'mud']
def g(d, w): return sum(a*getattr(d,f) for a,f in zip(w,F))+w[-1]
hist = BOOK[-10:]
cur = fit(hist, F)
while is_open():
    d = next_day()
    guess(d, g(d, cur))
    hist = (hist + learned())[-10:]
    cur = fit(hist, F)

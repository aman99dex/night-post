# The line through the last two visits. No learning at all.
visits = {}
while is_open():
    wait()
    letter = take()
    x = letter.dial
    last = visits.get(letter.station, ())
    guess = last[-1][1] if last else 20
    if len(last) == 2 and last[0][0] != last[1][0]:
        (a, b), (c, d) = last
        guess = b + (d - b) / (c - a) * (x - a)
    visits[letter.station] = (last + ((x, report(letter, guess)),))[-2:]

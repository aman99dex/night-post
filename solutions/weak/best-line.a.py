# The right direction, one step size for every station.
knobs = {}
while is_open():
    wait()
    letter = take()
    x = letter.dial
    tilt, shift = knobs.get(letter.station, (0, 20))
    guess = tilt * x + shift
    miss = report(letter, guess) - guess
    knobs[letter.station] = (tilt + 0.1 * miss * x, shift + 0.1 * miss)

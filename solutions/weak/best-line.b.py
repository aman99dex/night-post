# A tiny step, so that nothing can fly away.
knobs = {}
while is_open():
    wait()
    letter = take()
    x = letter.dial
    tilt, shift = knobs.get(letter.station, (0, 20))
    guess = tilt * x + shift
    miss = report(letter, guess) - guess
    knobs[letter.station] = (tilt + 0.000005 * miss * x, shift + 0.000005 * miss)

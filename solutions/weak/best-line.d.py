# One step for both knobs, made smaller when the dial is big.
knobs = {}
while is_open():
    wait()
    letter = take()
    x = letter.dial
    tilt, shift = knobs.get(letter.station, (0, 20))
    guess = tilt * x + shift
    miss = report(letter, guess) - guess
    step = 0.5 / (1 + x * x)
    knobs[letter.station] = (tilt + step * miss * x, shift + step * miss)

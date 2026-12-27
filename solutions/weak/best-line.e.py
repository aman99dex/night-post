# The right sizes, but a step that is much too big.
knobs = {}
while is_open():
    wait()
    letter = take()
    x = letter.dial
    tilt, shift, size, n = knobs.get(letter.station, (0, 20, 0, 0))
    n = n + 1
    size = size + (x * x - size) / n
    guess = tilt * x + shift
    miss = report(letter, guess) - guess
    knobs[letter.station] = (tilt + 1.2 * miss * x / size, shift + 1.2 * miss, size, n)

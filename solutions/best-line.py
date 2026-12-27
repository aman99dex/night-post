knobs = {}
RATE = 0.25

while is_open():
    wait()
    letter = take()
    x = letter.dial
    tilt, shift, size, n = knobs.get(letter.station, (0, 20, 0, 0))
    # How big is this dial usually? The mean of x * x.
    n = n + 1
    size = size + (x * x - size) / n
    guess = tilt * x + shift
    miss = report(letter, guess) - guess
    # Downhill for miss ** 2, with a step for each knob that fits its own size.
    tilt = tilt + RATE * miss * x / size
    shift = shift + RATE * miss
    knobs[letter.station] = (tilt, shift, size, n)

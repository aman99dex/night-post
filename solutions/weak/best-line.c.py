# The exact formula for the best line, over everything seen since dusk.
sums = {}
while is_open():
    wait()
    letter = take()
    x = letter.dial
    n, sx, sy, sxx, sxy = sums.get(letter.station, (0, 0, 0, 0, 0))
    d = n * sxx - sx * sx
    tilt = (n * sxy - sx * sy) / d if n > 1 and d else 0
    shift = (sy - tilt * sx) / n if n else 20
    y = report(letter, tilt * x + shift)
    sums[letter.station] = (n + 1, sx + x, sy + y, sxx + x * x, sxy + x * y)

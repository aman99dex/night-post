# Right formula, but it believes the volts of this one moment
while is_open():
    wait()
    lamp = take()
    volts, amps = read(lamp.rack)
    left = max(volts - lamp.drop, 0.1)
    hang(lamp, left / lamp.best, min(10, 2 * left * lamp.best))

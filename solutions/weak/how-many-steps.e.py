# The supply measured once, at the start.
known = sum(read_inner() for _ in range(200)) / 200
while is_open():
    wait()
    oven = take()
    ruler("inner")
    if read(oven) < 1000:
        volts = sum(read(oven) for _ in range(200)) / 200 * INNER / 1024
    else:
        ruler("supply")
        volts = sum(read(oven) for _ in range(200)) / 200 / known * INNER
    answer(oven, volts * 100)

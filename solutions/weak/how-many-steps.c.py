# Both rulers, but only 64 quick readings.
def mean(look, n):
    return sum(look() for _ in range(n)) / n

while is_open():
    wait()
    oven = take()
    ruler("inner")
    if read(oven) < 1000:
        volts = mean(lambda: read(oven), 64) * INNER / 1024
    else:
        ruler("supply")
        volts = mean(lambda: read(oven), 64) / mean(read_inner, 64) * INNER
    answer(oven, volts * 100)

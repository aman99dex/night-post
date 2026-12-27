def average(look, ticks):
    end = clock() + ticks
    total = count = 0
    while clock() < end:
        total += look()
        count += 1
    return total / count

while is_open():
    wait()
    oven = take()
    ruler("inner")
    if read(oven) < 1000:
        volts = average(lambda: read(oven), 200) * INNER / 1024
    else:
        ruler("supply")
        step = average(lambda: read(oven), 200)
        known = average(read_inner, 60)
        volts = step / known * INNER
    answer(oven, volts * 100)

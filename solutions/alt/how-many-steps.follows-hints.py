def average(look):
    end = clock() + 200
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
        step = average(lambda: read(oven))
        volts = step * INNER / 1024
    else:
        ruler("supply")
        step = average(lambda: read(oven))
        known = average(read_inner)
        volts = step / known * INNER
    answer(oven, volts * 100)

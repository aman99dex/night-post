# Reads oven and inner source in turn for two swings, keeps lists, chooses the ruler from one rough look.
while is_open():
    wait()
    oven = take()
    ruler("supply")
    rough = read(oven) * 5 / 1024 * 100
    if rough < 109:
        ruler("inner")
        steps = [read(oven) for _ in range(200)]
        volts = sum(steps) / len(steps) * INNER / 1024
    else:
        a = []
        b = []
        end = clock() + 200
        while clock() < end:
            a.append(read(oven))
            b.append(read_inner())
        volts = INNER * sum(a) / sum(b)
    answer(oven, volts * 100)

# Averages 50 quick readings against the supply, five volts on paper.
while is_open():
    wait()
    oven = take()
    total = 0
    for _ in range(50):
        total += read(oven)
    answer(oven, total / 50 * 5.0 / 1024 * 100)

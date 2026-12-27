# The fine ruler for everything, over a whole swing.
ruler("inner")
while is_open():
    wait()
    oven = take()
    total = 0
    for _ in range(200):
        total += read(oven)
    answer(oven, total / 200 * INNER / 1024 * 100)

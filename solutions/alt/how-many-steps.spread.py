# Two whole swings on both rulers, no cleverness about time.
def mean(look, n):
    return sum(look() for _ in range(n)) / n

while is_open():
    wait()
    oven = take()
    ruler("inner")
    step = mean(lambda: read(oven), 200)
    if step > 1010:
        ruler("supply")
        step = mean(lambda: read(oven), 200) / mean(read_inner, 100) * 1024
    answer(oven, step * INNER / 1024 * 100)

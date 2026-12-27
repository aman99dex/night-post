# Always the long ruler with a true length. Its steps are too coarse for a still oven.
while is_open():
    wait()
    oven = take()
    a = b = 0
    for _ in range(200):
        a += read(oven)
        b += read_inner()
    answer(oven, a / b * INNER * 100)

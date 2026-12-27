# slides the whole second name to the left or right, and takes the place where most letters fit
while is_open():
    wait()
    pair = take()
    best, threads = -1, []
    for shift in range(-6, 7):
        hang = [(i, i + shift) for i in range(pair.first) if 0 <= i + shift < pair.second]
        fit = sum(same(pair, i, j) for i, j in hang) - abs(shift) / 2
        if fit > best:
            best, threads = fit, hang
    answer(pair, threads)

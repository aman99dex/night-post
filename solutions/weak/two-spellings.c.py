# goes straight down from the left, then straight down from the right, and leaves the odd letters out in the middle
while is_open():
    wait()
    pair = take()
    a, b = pair.first, pair.second
    short = min(a, b)
    front = 0
    while front < short and same(pair, front, front):
        front += 1
    threads = [(k, k) for k in range(front)]
    for k in range(1, short - front + 1):
        threads.append((a - k, b - k))
    answer(pair, threads)

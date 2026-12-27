# Smooths first, then sends only when the light has really moved.
def step(a, b):
    return (b - a + 180) % 360 - 180

while is_open():
    reel = next_reel()
    size = reel.quickest // 4
    where = last = look(reel)
    sent = held = None
    while reel.left > 0:
        middle = reel.frame + size / 2
        seen = []
        for _ in range(size):
            now = look(reel)
            where += step(last, now)
            last = now
            seen.append(where)
        mean = sum(seen) / size
        if sent is None or abs(mean - sent) > 20 or reel.left == 0:
            if held:
                send(reel, held[0], held[1] % 360)
            send(reel, middle, mean % 360)
            sent = mean
            held = None
        else:
            held = (middle, mean)

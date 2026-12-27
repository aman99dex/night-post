# Whole reel into a list first, then a smooth copy, then every so many of it.
while is_open():
    reel = next_reel()
    n = reel.left
    line = [look(reel)]
    for _ in range(n - 1):
        d = look(reel) - line[-1] % 360
        if d > 180: d -= 360
        if d < -180: d += 360
        line.append(line[-1] + d)
    gap = reel.quickest // 3
    for a in range(0, n, gap):
        part = line[a:a + gap]
        send(reel, a + len(part) / 2, sum(part) / len(part))

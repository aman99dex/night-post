# Averages the degrees as they come, so 359 and 1 make 180.
while is_open():
    reel = next_reel()
    gap = reel.quickest // 4
    while reel.left > 0:
        first = reel.frame
        total = 0
        for _ in range(gap):
            total += look(reel)
        send(reel, first + gap / 2, total / gap)

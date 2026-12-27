# Often enough for the quickest turn, but each number is a single frame.
while is_open():
    reel = next_reel()
    gap = reel.quickest // 4
    while reel.left > 0:
        send(reel, reel.frame, look(reel))
        skip(reel, gap - 1)

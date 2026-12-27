# A calm average, but over a whole turn. The pen cannot know how far it went.
def step(a, b):
    return (b - a + 180) % 360 - 180

while is_open():
    reel = next_reel()
    gap = reel.quickest
    where = last = 0
    while reel.left > 0:
        first = reel.frame
        total = 0
        for _ in range(gap):
            now = look(reel)
            where += step(last, now)
            last = now
            total += where
        send(reel, first + gap / 2, total / gap)

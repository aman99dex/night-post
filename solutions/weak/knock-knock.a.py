# Copies first and clears at once, so the hole is small. It is still a hole.
count = 0
weight = 0
stones = 0

def knock():
    global count, weight, stones
    w = scale()
    count += 1
    weight += w
    if w >= 200:
        stones += 1

on_knock(knock)
while is_open():
    if bell():
        n = count
        total = weight
        count = 0
        weight = 0
        report(n, total)
    elif stones:
        hold()
        stones -= 1
        release()
        clear_stone()
    else:
        sleep()

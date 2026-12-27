# Guards the report, and forgets that the count of stones is shared as well.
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
        hold()
        n, total = count, weight
        count = 0
        weight = 0
        release()
        report(n, total)
    elif stones:
        clear_stone()
        stones -= 1
    else:
        sleep()

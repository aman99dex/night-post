# The function only counts. The main program copies and clears with the door shut, and does the slow work with it open.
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
        hold()
        stones -= 1
        release()
        clear_stone()
    else:
        sleep()

# The same, in one line. One line is not one step.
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
        n, total, count, weight = count, weight, 0, 0
        report(n, total)
    elif stones:
        hold()
        stones -= 1
        release()
        clear_stone()
    else:
        sleep()

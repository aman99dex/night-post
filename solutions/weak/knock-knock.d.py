# Clears the stone at once, inside the function. Everything that knocks in the meantime is lost.
count = 0
weight = 0

def knock():
    global count, weight
    w = scale()
    count += 1
    weight += w
    if w >= 200:
        clear_stone()

on_knock(knock)
while is_open():
    if bell():
        hold()
        n, total = count, weight
        count = 0
        weight = 0
        release()
        report(n, total)
    else:
        sleep()

# The classic: see an edge, wait 20 ms, look again, and stay with this button until it is up.
while is_open():
    for b in range(BUTTONS):
        if read(b):
            t = clock()
            delay(20)
            if read(b):
                stopped = False
                while read(b):
                    if not stopped and clock() - t >= 1000:
                        stop(b)
                        stopped = True
                    delay(1)
                delay(20)
                if not stopped:
                    click(b)

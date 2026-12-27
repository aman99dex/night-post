# Good wiring, and a slow rhythm that is the same for every coil
while is_open():
    wait()
    order = take()
    rig(order, 4.3 / 0.015, 0.8 * 36 / order.high)
    switch(True)
    while amps() < order.high * 0.9:
        pause(1)
        if amps() > order.low and 24 / order.ohms < order.high:
            break
    end = clock() + order.hold
    while clock() < end:
        switch(False)
        pause(10)
        switch(True)
        pause(10)
    let_go(order)

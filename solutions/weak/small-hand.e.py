# Everything right, but the base resistor is far too big
while is_open():
    wait()
    order = take()
    rig(order, 2200, 0.8 * 36 / order.high)
    top = order.low + 0.8 * (order.high - order.low)
    bottom = order.low + 0.4 * (order.high - order.low)
    switch(True)
    while amps() < bottom:
        pause(1)
    end = clock() + order.hold
    while clock() < end:
        now = amps()
        if now > top:
            switch(False)
        elif now < bottom:
            switch(True)
        pause(1)
    let_go(order)

while is_open():
    wait()
    order = take()
    # twice the current the transistor needs, but never too much for the pin
    push = min(2 * order.high / order.gain, 0.018)
    # as narrow a way home as the transistor can stand, with some room
    home = 0.8 * (60 - 24) / order.high
    rig(order, (5 - 0.7) / push, home)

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

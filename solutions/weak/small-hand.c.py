# Good wiring, but the coil simply stays on
while is_open():
    wait()
    order = take()
    rig(order, 4.3 / 0.015, 0.8 * 36 / order.high)
    switch(True)
    while amps() < order.low:
        pause(1)
    pause(order.hold + 1)
    let_go(order)

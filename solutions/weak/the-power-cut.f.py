# Only the three important ones, all the time.
share = 100
while is_open():
    for load in LOADS[:3]:
        if load.wanted and not load.on:
            turn_on(load)
            pause()
        if load.on and not load.wanted:
            turn_off(load)
    share = 100
    panel(share)
    while share and look().volts > 14.2:
        share -= 10
        panel(share)
    ten_minutes()

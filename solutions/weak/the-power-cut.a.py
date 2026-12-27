# One start at a time, and power for whoever wants it.
while is_open():
    for load in LOADS:
        if load.wanted and not load.on:
            turn_on(load)
            pause()
        if load.on and not load.wanted:
            turn_off(load)
    if look().volts > 14.2:
        panel(50)
    else:
        panel(100)
    ten_minutes()

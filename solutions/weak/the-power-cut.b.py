# Careful with starts and with the panel, but it believes the volts on the meter. The limit was tuned by hand.
while is_open():
    now = look()
    for i, load in enumerate(LOADS):
        good = i < 3 or now.volts > 12.05
        if load.on and not (load.wanted and good):
            turn_off(load)
        if load.wanted and good and not load.on:
            if look().volts - (load.amps + load.jump) * OHMS > 10.7:
                turn_on(load)
                pause()
    share = 100
    panel(share)
    while share > 0 and look().volts > 14.2:
        share -= 5
        panel(share)
    ten_minutes()

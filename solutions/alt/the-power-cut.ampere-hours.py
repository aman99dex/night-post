# Counts ampere-hours all night, and learns the true size of the battery from the resting voltage.
def rest_charge():
    a = [look() for _ in range(12)]
    return (sum(x.volts + x.amps * OHMS for x in a) / 12 - 11.89) / 0.76

holds = LABEL * 0.6
level = rest_charge()
left = holds * 0.9
used = 0
while is_open():
    now = look()
    if now.sun > 0.5:
        level = None
        panel(0)
        left = rest_charge() * holds
    elif level is None:
        level, used = rest_charge(), 0
        left = level * holds
    elif level - rest_charge() > 0.12:
        after = rest_charge()
        holds = used / (level - after)      # a real measurement of the size
        left = after * holds
    night = (32.5 - now.hour) % 24 if now.hour >= 16 or now.hour < 8.5 else 10
    spare = left - night * sum(load.amps for load in LOADS[:3]) - 0.08 * holds
    for i, load in enumerate(LOADS):
        if i < 3:
            may = True
        elif load.name == "pump":
            may = now.sun > 9 or 14 < now.hour < 18
        else:
            may = spare > (1 if load.on else 2)
        if load.on and not (load.wanted and may):
            turn_off(load)
        elif load.wanted and may and not load.on:
            if look().volts - (load.amps + load.jump) * OHMS > 10.7:
                turn_on(load)
                pause()
    percent = 100
    panel(percent)
    while percent and look().volts > 14.1:
        percent -= 5
        panel(percent)
    amps = look().amps
    used += amps / 6
    left -= amps / 6
    ten_minutes()

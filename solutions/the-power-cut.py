SAFE = LOADS[:3]
WISHES = sorted([load for load in LOADS[3:] if load.name != "pump"], key=lambda load: load.amps)
share = 100
size = LABEL * 0.6      # a careful guess, until we have measured it
mark = None             # the charge when the sun went down
used = 0                # ampere-hours since then

def charge():
    """Between 0 and 1. The sag is added back, and the panel is off while we look."""
    panel(0)
    looks = [look() for _ in range(20)]
    panel(share)
    rest = sum(now.volts + now.amps * OHMS for now in looks) / 20
    return (rest - 11.89) / 0.76

def start(load):
    if look().volts - (load.amps + load.jump) * OHMS > 10.7:
        turn_on(load)
        pause()

while is_open():
    now = look()
    full = charge()
    # how many ampere-hours went out for each part of the charge?
    if now.sun > 0:
        mark = None
    elif mark is None:
        mark, used = full, 0
    elif mark - full > 0.15:
        size = used / (mark - full)

    if now.hour >= 16 or now.hour < 8.5:
        hours = (32.5 - now.hour) % 24
        spare = (full - 0.08) * size - hours * sum(load.amps for load in SAFE)
    else:
        spare = (full - 0.7) * size

    for load in SAFE:
        if load.on and not load.wanted:
            turn_off(load)
        elif load.wanted and not load.on:
            start(load)
    for load in WISHES:                      # the cheapest first
        ok = load.wanted and spare > load.amps * (0.4 if load.on else 0.8)
        if ok:
            spare -= load.amps * 0.5
            if not load.on:
                start(load)
        elif load.on:
            turn_off(load)
    for load in LOADS:
        if load.name == "pump":
            if load.on and not load.wanted:
                turn_off(load)
            elif load.wanted and not load.on and (now.sun > 10 or now.hour > 13):
                start(load)

    # keep the battery just under the voltage where it boils
    share = 100
    panel(share)
    while share > 0 and look().volts > 14.2:
        share -= 5
        panel(share)
    used += look().amps / 6
    ten_minutes()

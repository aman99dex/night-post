# The last hint, filled in.
size = 60
first = None
out = 0

def charge():
    panel(0)
    now = [look() for i in range(10)]
    panel(100)
    return (sum(x.volts + x.amps * OHMS for x in now) / 10 - 11.89) / 0.76

while is_open():
    now = look()
    full = charge()
    if now.sun > 0:
        first = None
    elif first is None:
        first = full
        out = 0
    elif first - full > 0.1:
        size = out / (first - full)
    hours = (8.5 - now.hour) % 24 if now.sun < 5 else 12
    need = hours * sum(load.amps for load in LOADS[:3])
    for i, load in enumerate(LOADS):
        if load.name == "pump":
            may = load.wanted and (now.sun > 10 or 14 < now.hour < 18)
        else:
            may = load.wanted and (i < 3 or full * size > need + 6)
        if not may:
            turn_off(load)
        elif not load.on and look().volts - (load.amps + load.jump) * OHMS > 10.6:
            turn_on(load)
            pause()
    share = 100
    panel(share)
    while share > 0 and look().volts > 14.2:
        share -= 5
        panel(share)
    out += look().amps / 6
    ten_minutes()

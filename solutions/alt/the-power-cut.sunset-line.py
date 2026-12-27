# Never measures the size. A straight line from the charge at sunset to almost nothing in the morning:
# above it everything may run, below it only the first three.
top = 0.9
while is_open():
    now = look()
    panel(0)
    looks = [look() for _ in range(10)]
    full = (sum(x.volts + x.amps * OHMS for x in looks) / 10 - 11.89) / 0.76
    if 8.5 <= now.hour < 16:
        top = full
        line = 0.5
    else:
        line = 0.1 + (top - 0.1) * ((32.5 - now.hour) % 24) / 16.5
    for i, load in enumerate(LOADS):
        may = load.wanted and (i < 3 or full > line)
        if load.name == "pump":
            may = load.wanted and (now.sun > 9 or now.hour > 13)
        if load.on and not may:
            turn_off(load)
        elif may and not load.on and look().volts - (load.amps + load.jump) * OHMS > 10.7:
            turn_on(load)
            pause()
    percent = 100
    panel(percent)
    while percent > 0 and look().volts > 14.2:
        percent -= 10
        panel(percent)
    ten_minutes()

# Every number is right. Rings the bell when the hour is complete.
rain = {}
reached = {g: 0 for g in range(GAUGES)}   # newest measuring time of each gauge
heard = {g: 0 for g in range(GAUGES)}     # when we last heard from it
hour = 0

while is_open():
    report = next_report()
    now = clock()
    if report:
        reached[report.gauge] = report.time
        heard[report.gauge] = now
        h = report.time // HOUR
        rain[h] = rain.get(h, 0) + report.mm
        if h < hour:
            correct(h, rain[h])
            if rain[h] >= FLOOD:
                bell(h)
    # everything before this moment has arrived, for every gauge that still talks
    safe = min((reached[g] for g in reached if now - heard[g] < QUIET), default=now)
    while hour < HOURS and safe >= (hour + 1) * HOUR:
        if rain.get(hour, 0) >= FLOOD:
            bell(hour)
        tell(hour, rain.get(hour, 0))
        hour += 1

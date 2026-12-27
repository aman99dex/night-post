# Every number is right. Rings the bell when an hour has most of the rain it needs, to be early.
rain = {}
rung = set()                              # hours whose bell has rung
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
        if rain[h] >= FLOOD * 0.7 and h not in rung:
            bell(h)
            rung.add(h)
        if h < hour:
            correct(h, rain[h])
    # everything before this moment has arrived, for every gauge that still talks
    safe = min((reached[g] for g in reached if now - heard[g] < QUIET), default=now)
    while hour < HOURS and safe >= (hour + 1) * HOUR:
        tell(hour, rain.get(hour, 0))
        hour += 1

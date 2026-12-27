# An hour is over when every gauge has moved on. Never gives up on a gauge.
rain = {}
reached = {g: 0 for g in range(GAUGES)}
hour = 0
while is_open():
    report = next_report()
    if report:
        reached[report.gauge] = report.time
        h = report.time // HOUR
        rain[h] = rain.get(h, 0) + report.mm
        if rain[h] >= FLOOD:
            bell(h)
        if h < hour:
            correct(h, rain[h])
    while hour < HOURS and min(reached.values()) >= (hour + 1) * HOUR:
        tell(hour, rain.get(hour, 0))
        hour += 1

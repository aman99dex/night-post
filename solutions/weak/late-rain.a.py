# Waits a good while after the end of each hour, then tells it.
WAIT = HOUR * 2
rain = {}
hour = 0
while is_open():
    report = next_report()
    if report:
        h = report.time // HOUR
        rain[h] = rain.get(h, 0) + report.mm
        if rain[h] >= FLOOD:
            bell(h)
        if h < hour <= HOURS:
            correct(h, rain[h])
    while hour < HOURS and clock() >= (hour + 1) * HOUR + WAIT:
        tell(hour, rain.get(hour, 0))
        hour += 1

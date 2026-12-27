# Closes an hour when the newest report is a full hour past its end.
rain = {}
newest = 0
hour = 0
while is_open():
    report = next_report()
    if report:
        newest = max(newest, report.time)
        h = report.time // HOUR
        rain[h] = rain.get(h, 0) + report.mm
        if rain[h] >= FLOOD:
            bell(h)
        if h < hour:
            correct(h, rain[h])
    while hour < HOURS and newest >= (hour + 1) * HOUR + HOUR:
        tell(hour, rain.get(hour, 0))
        hour += 1

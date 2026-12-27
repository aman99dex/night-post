# Remembers which gauges were missing in each hour. Sends a new total only when a missing gauge has passed the hour and the number has changed.
rain = {}
reached = [0] * GAUGES
heard = [0] * GAUGES
open_ends = {}      # hour -> [missing gauges, what the mill was told]
hour = 0

while is_open():
    report = next_report()
    now = clock()
    if report:
        g = report.gauge
        h = report.time // HOUR
        rain[h] = rain.get(h, 0) + report.mm
        if rain[h] >= FLOOD:
            bell(h)
        reached[g] = report.time
        heard[g] = now
        for h, end in list(open_ends.items()):
            missing, told = end
            if g in missing and reached[g] >= (h + 1) * HOUR:
                missing.discard(g)
                if rain[h] != told:
                    correct(h, rain[h])
                    end[1] = rain[h]
                if not missing:
                    del open_ends[h]
    while hour < HOURS and now >= (hour + 1) * HOUR:
        missing = {g for g in range(GAUGES) if reached[g] < (hour + 1) * HOUR}
        if any(now - heard[g] < QUIET for g in missing):
            break
        tell(hour, rain.get(hour, 0))
        if missing:
            open_ends[hour] = [missing, rain.get(hour, 0)]
        hour += 1

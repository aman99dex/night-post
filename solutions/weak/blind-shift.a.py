# Look at the slowest letters and blame the longest step.
while is_open():
    wait()
    alarm = take()
    slowest = sorted(log(alarm), key=lambda e: e.took, reverse=True)[:10]
    total = {}
    for entry in slowest:
        for step in trace(alarm, entry.letter)[1:]:
            total[step.station] = total.get(step.station, 0) + step.took
    repair(alarm, max(total, key=lambda s: total[s]))

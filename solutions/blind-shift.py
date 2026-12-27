def own_times(steps):
    own = {}
    for step in steps:
        own[step.station] = own.get(step.station, 0) + step.took
        if step.inside:
            own[step.inside] = own.get(step.inside, 0) - step.took
    return own

while is_open():
    wait()
    alarm = take()
    slowest = sorted(log(alarm), key=lambda e: e.took, reverse=True)[:10]
    total = {}
    for entry in slowest:
        own = own_times(trace(alarm, entry.letter))
        for station in own:
            total[station] = total.get(station, 0) + own[station]
    repair(alarm, max(total, key=lambda s: total[s]))

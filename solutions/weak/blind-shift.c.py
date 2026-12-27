# The one slowest letter of the shift tells the whole story.
while is_open():
    wait()
    alarm = take()
    worst = max(log(alarm), key=lambda e: e.took)
    own = {}
    for step in trace(alarm, worst.letter):
        own[step.station] = own.get(step.station, 0) + step.took
        if step.inside:
            own[step.inside] = own.get(step.inside, 0) - step.took
    repair(alarm, max(own, key=lambda s: own[s]))

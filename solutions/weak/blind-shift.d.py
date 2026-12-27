# Follow every letter. Then nothing can hide.
while is_open():
    wait()
    alarm = take()
    votes = {}
    for i in range(alarm.letters):
        own = {}
        for step in trace(alarm, i):
            own[step.station] = own.get(step.station, 0) + step.took
            if step.inside:
                own[step.inside] = own.get(step.inside, 0) - step.took
        top = max(own, key=lambda s: own[s])
        if own[top] > 400:
            votes[top] = votes.get(top, 0) + 1
    repair(alarm, max(votes, key=lambda s: votes[s]))

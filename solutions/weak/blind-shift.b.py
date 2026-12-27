# Follow a fair sample of the letters, step by step.
import random
while is_open():
    wait()
    alarm = take()
    own = {}
    for i in range(min(40, alarm.letters)):
        for step in trace(alarm, random.randint(0, alarm.letters - 1)):
            own[step.station] = own.get(step.station, 0) + step.took
            if step.inside:
                own[step.inside] = own.get(step.inside, 0) - step.took
    repair(alarm, max(own, key=lambda s: own[s]))

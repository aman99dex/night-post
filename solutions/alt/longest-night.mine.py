from math import ceil
from collections import deque
good, dial = FIRST, DIAL
speeds = {FIRST: 20}
seen = {FIRST}
trial = None
tn = tl = bn = bl = 0
odd = {}
peak = deque(maxlen=10)
while is_open():
    now = minute()
    ms = machines()
    alive = []
    for m in ms:
        if m.ready and m.done == 0 and m.lost > 4:
            stop(m.name)
        else:
            alive.append(m)
    base = [m for m in alive if m.ready and m.version == good and m.dial == dial]
    bd = sum(m.done for m in base)
    blost = sum(m.lost for m in base)
    # drift
    for m in alive:
        if m.ready and m.dial != dial and m.done + m.lost > 0:
            o = odd.setdefault(m.name + ":" + str(m.dial), [0, 0, 0, 0])
            o[0] += m.lost
            o[1] += m.done + m.lost
            o[2] += blost
            o[3] += bd + blost
            if o[1] >= 50 and o[3] > 0:
                gap = o[0] / o[1] - o[2] / o[3]
                if gap < -0.2:
                    dial = m.dial
                    for x in alive:
                        turn(x.name, dial)
                    odd = {}
                    tn = tl = bn = bl = 0
                    break
                turn(m.name, dial)
                odd.pop(m.name + ":" + str(m.dial))
    # canary
    if trial is None and now.offer.name not in seen:
        trial = now.offer.name
        speeds[trial] = now.offer.speed
        seen.add(trial)
        tn = tl = bn = bl = 0
        start(trial, dial)
        start(trial, dial)
    elif trial:
        t = [m for m in alive if m.version == trial and m.ready and m.dial == dial]
        tn += sum(m.done + m.lost for m in t)
        tl += sum(m.lost for m in t)
        bn += bd + blost
        bl += blost
        if tn > 80 and bn > 0 and tl / tn > bl / bn + 0.2 or tn > 400 and bn > 0:
            if tl / tn < bl / bn + 0.05:
                good = trial
            else:
                for m in alive:
                    if m.version == trial:
                        stop(m.name)
                alive = [m for m in alive if m.version != trial]
            trial = None
        elif not [m for m in alive if m.version == trial]:
            start(trial, dial)
    # scale
    peak.append((now.arrived * 1.15 + now.waiting / 4) / speeds[good])
    need = max(2, ceil(max(peak)))
    mine = [m for m in alive if m.version == good]
    for i in range(need - len(mine)):
        start(good, dial)
    for m in mine[need:]:
        stop(m.name)
    if len([m for m in mine if m.ready]) >= need:
        for m in alive:
            if m.version != good and m.version != trial:
                stop(m.name)

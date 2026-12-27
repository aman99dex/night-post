# Starts machines when the ready ones cannot keep up, one at a time.
from math import ceil
from collections import deque

best, speed, dial = FIRST, 20, DIAL
trial = None          # the version we are testing
judged = {FIRST}
new = [0, 0]          # letters done and lost by the trial machines
old = [0, 0]
tested = {}           # machine turned by hand -> [done, lost, done by the rest, lost by the rest]
recent = deque(maxlen=9)

def part_lost(done, lost):
    return lost / max(1, done + lost)

while is_open():
    now = minute()
    fleet = []
    # Health: a machine that is ready and finishes nothing is stuck.
    # A warming machine also finishes nothing, and must be left alone.
    for m in machines():
        if m.ready and m.done == 0 and m.lost >= 3:
            stop(m.name)
        else:
            fleet.append(m)

    # Drift: a hand on one machine is a small experiment. Read the result.
    same = [m for m in fleet if m.ready and m.dial == dial and m.version == best]
    d = sum(m.done for m in same)
    l = sum(m.lost for m in same)
    for m in fleet:
        if m.dial != dial and m.ready:
            t = tested.setdefault((m.name, m.dial), [0, 0, 0, 0])
            for i, x in enumerate((m.done, m.lost, d, l)):
                t[i] += x
            if t[0] + t[1] >= 40:
                mine, rest = part_lost(t[0], t[1]), part_lost(t[2], t[3])
                if mine < rest - 0.15:
                    dial = m.dial
                    tested = {}
                    new, old = [0, 0], [0, 0]
                    for x in fleet:
                        turn(x.name, dial)
                    break
                elif mine > rest + 0.15 or t[0] + t[1] >= 120:
                    turn(m.name, dial)
                    del tested[(m.name, m.dial)]

    # Canary: two machines try the new version first.
    if trial is None and now.offer.name not in judged:
        trial = now.offer
        new, old = [0, 0], [0, 0]
    if trial:
        mine = [m for m in fleet if m.version == trial.name]
        for m in mine:
            if m.ready and m.dial == dial:
                new[0] += m.done
                new[1] += m.lost
        old[0] += d
        old[1] += l
        n = new[0] + new[1]
        worse = part_lost(new[0], new[1]) - part_lost(old[0], old[1])
        if n >= 60 and worse > 0.15 or n >= 250 and worse > 0.04:
            judged.add(trial.name)
            for m in mine:
                stop(m.name)
            fleet = [m for m in fleet if m.version != trial.name]
            trial = None
        elif n >= 250:
            judged.add(trial.name)
            best, speed = trial.name, trial.speed
            trial = None
        else:
            for i in range(2 - len(mine)):
                start(trial.name, dial)

    # Scaling: from what arrives and what waits, counting machines that still warm up.
    recent.append(now.arrived * 1.2 + now.waiting / 4)
    need = sum(1 for m in fleet if m.version == best) + (1 if now.waiting > 0 else -1 if now.arrived < 0.5 * speed * len(fleet) else 0)
    need = max(1, need)
    current = [m for m in fleet if m.version == best]
    for i in range(need - len(current)):
        start(best, dial)
    ready = sum(m.speed for m in current if m.ready)
    if trial is None:
        for m in fleet:
            if m.version != best and ready > max(recent) * 0.8:
                stop(m.name)
    for m in current[need:]:
        stop(m.name)

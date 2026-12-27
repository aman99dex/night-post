# The whole table is worked out before the first beat, one row for every case.
names = []
for w in (0, 1):
    for t in range(41): names.append(('road', w, t))
for t in range(8): names.append(('clear', 1, t))
names.append(('raise', 1, 0))
for t in range(4): names.append(('ships', 0, t))
for w in (0, 1):
    names.append(('ending', w, 0))
    names.append(('lower', w, 0))
num = {s: i for i, s in enumerate(names)}
def go(s, bell, car, on, gap, flat, up):
    k, w, t = s
    w = 1 if bell else w
    if k == 'road':
        if not flat: return ('lower', w, 0), False, False, 'stop'
        if w and t >= 40: return ('clear', 1, 0), False, False, 'stop'
        return ('road', w, min(40, t + 1)), True, False, 'stop'
    if k == 'clear':
        if t < 7: return ('clear', 1, t + 1), False, False, 'stop'
        if on: return s, False, False, 'stop'
        return ('raise', 1, 0), False, False, 'up'
    if k == 'raise':
        if on: return ('clear', 1, 0), False, False, 'stop'
        if up: return ('ships', 0, 0), False, True, 'stop'
        return ('raise', 1, 0), False, False, 'up'
    if k == 'ships':
        if not up: return ('lower', 1, 0), False, False, 'stop'
        if gap or bell: return ('ships', 0, 0), False, True, 'stop'
        if t < 3: return ('ships', 0, t + 1), False, True, 'stop'
        return ('ending', w, 0), False, False, 'stop'
    if k == 'ending':
        if gap: return ('ending', w, 0), False, False, 'stop'
        return ('lower', w, 0), False, False, 'down'
    if k == 'lower':
        if gap: return ('ending', w, 0), False, False, 'stop'
        if flat: return ('road', w, 0), True, False, 'stop'
        return ('lower', w, 0), False, False, 'down'
table = {}
for state in range(STATES):
    for case in range(64):
        see = [case >> k & 1 == 1 for k in range(6)]
        if state < len(names):
            s, a, b, c = go(names[state], *see)
        else:
            s, a, b, c = ('ending', 1, 0), False, False, 'stop'
        table[state, case] = (num[s], a, b, c)

def step(state, *see):
    return table[state, sum(x << k for k, x in enumerate(see))]

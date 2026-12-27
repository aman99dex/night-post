# Sort by kind once. Try each way of going through a gate, keep the cheapest, look again when it gets worse.
cost = {}
while is_open():
    tray = next_tray()
    by = {}
    for l in tray: by.setdefault(l.kind, []).append(l)
    kinds = [l for k in sorted(by) for l in by[k]]
    for g in GATES:
        ms = ['kind', 'plain'] + (['both'] if g.quiet else [])
        c = cost.setdefault(g.id, {})
        m = next((m for m in ms if m not in c), None) or min(ms, key=lambda m: c[m])
        a = clock()
        if m == 'both':
            for l in tray: both(l, g)
        else:
            for l in (kinds if m == 'kind' else tray): walk(l, g, fork(l, g))
        x = clock() - a
        if m in c and x > 1.5 * c[m] + 100: cost[g.id] = {}
        else: c[m] = min(x, c.get(m, x))

# three way merge: applied, plan, live. Kahn style passes for order
applied = {p.name: p.dial for p in read_plan()}
while is_open():
    wait()
    plan = {p.name: p for p in read_plan()}
    live = {m.name: m for m in look()}
    # strangers
    doomed = []
    for n in live:
        if n not in plan:
            if n in applied:
                doomed.append(n)
            elif inspect(n).carried > 0:
                adopt(n)
                applied[n] = live[n].dial
            else:
                doomed.append(n)
    while doomed:
        leaf = [n for n in doomed if not any(n in live[o].needs for o in live)]
        if not leaf:
            break
        for n in leaf:
            remove(n)
            del live[n]
            applied.pop(n, None)
            doomed.remove(n)
    # drift
    for n in live:
        if n in plan and live[n].dial != plan[n].dial:
            if applied.get(n) == plan[n].dial and inspect(n).lost <= 5:
                adopt(n)
                applied[n] = live[n].dial
            else:
                put(n)
                applied[n] = plan[n].dial
    # builds
    todo = [n for n in plan if n not in live]
    up = set(live)
    while todo:
        ok = [n for n in todo if all(x in up for x in plan[n].needs)]
        if not ok:
            break
        for n in ok:
            put(n)
            up.add(n)
            applied[n] = plan[n].dial
            todo.remove(n)

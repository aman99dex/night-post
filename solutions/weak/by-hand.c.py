# Remembers nothing. If a machine works as it stands, it stays that way.
last = {p.name: p.dial for p in read_plan()}

def place(name, plan, real, seen):
    if name in seen:
        return
    seen.add(name)
    for need in plan[name].needs:
        if need in plan:
            place(need, plan, real, seen)
    if name not in real:
        put(name)
        last[name] = plan[name].dial

def take_out(name, real, gone):
    for m in list(real.values()):
        if name in m.needs and m.name in real:
            take_out(m.name, real, gone)
    remove(name)
    gone.add(name)
    del real[name]

while is_open():
    wait()
    plan = {p.name: p for p in read_plan()}
    real = {m.name: m for m in look()}
    strangers = [n for n in real if n not in plan]
    gone = set()
    for name in strangers:
        if name in gone:
            continue
        # The office struck it out, or it never did anything.
        if inspect(name).carried == 0:
            take_out(name, real, gone)
            last.pop(name, None)
        else:
            adopt(name)
            last[name] = real[name].dial
    seen = set()
    for name in [n for n in plan if n not in real]:
        place(name, plan, real, seen)
    for name in plan:
        if name in real and real[name].dial != plan[name].dial:
            moved_by_hand = last.get(name) == plan[name].dial
            if inspect(name).lost <= 5:
                adopt(name)
                last[name] = real[name].dial
            else:
                put(name)
                last[name] = plan[name].dial

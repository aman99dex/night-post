# Prepares every answer, and prepares all of them again after every 400 picks.
picks = dict(book())
top = {}

def prepare():
    top.clear()
    for name in sorted(picks, key=lambda name: -picks[name]):
        for i in range(1, len(name) + 1):
            best = top.setdefault(name[:i], [])
            if len(best) < 5:
                best.append(name)

prepare()
since = 0
while is_open():
    wait()
    item = take()
    if item.kind == 'pick':
        picks[item.name] += 1
        since += 1
        if since == 400:
            prepare()
            since = 0
    else:
        show(item, top.get(item.typed, []))

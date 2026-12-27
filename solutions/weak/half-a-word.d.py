# Prepares every answer and moves names up and down in it, but a name that is not in a list never gets in.
picks = {}      # name -> how often it was picked
top = {}        # the letters so far -> the 5 best names, ready to show

entries = book()
entries.sort(key=lambda e: -e[1])
for name, n in entries:
    picks[name] = n
    for i in range(1, len(name) + 1):
        best = top.setdefault(name[:i], [])
        if len(best) < 5:
            best.append(name)

def picked(name):
    picks[name] += 1
    n = picks[name]
    for i in range(1, len(name) + 1):
        best = top[name[:i]]
        if name in best:
            at = best.index(name)
        else:
            continue
        while at > 0 and picks[best[at - 1]] < n:   # climb past everybody with fewer picks
            best[at] = best[at - 1]
            at -= 1
        best[at] = name

while is_open():
    wait()
    item = take()
    if item.kind == 'pick':
        picked(item.name)
    else:
        show(item, top.get(item.typed, []))

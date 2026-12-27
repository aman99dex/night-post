# Finds the names for a beginning when somebody types it the first time, and keeps that list right.
from bisect import bisect_left
from heapq import nlargest
picks = dict(book())
names = sorted(picks)
top = {}
while is_open():
    wait()
    item = take()
    if item.kind == 'pick':
        picks[item.name] += 1
        for i in range(1, len(item.name) + 1):
            k = item.name[:i]
            if k in top:
                t = top[k]
                if item.name not in t: t.append(item.name)
                t.sort(key=lambda n: -picks[n])
                del t[5:]
    else:
        k = item.typed
        if k not in top:
            a = bisect_left(names, k); b = bisect_left(names, k + '~')
            top[k] = nlargest(5, names[a:b], key=lambda n: picks[n])
        show(item, top[k])

# Remembers each answer. When somebody picks a name, forgets the answers that name could change.
from bisect import bisect_left
from heapq import nlargest
picks = dict(book())
names = sorted(picks)
ready = {}
while is_open():
    wait()
    item = take()
    if item.kind == 'pick':
        picks[item.name] += 1
        for i in range(1, len(item.name) + 1):
            ready.pop(item.name[:i], None)
    else:
        if item.typed not in ready:
            first = bisect_left(names, item.typed)
            last = bisect_left(names, item.typed + '~')
            ready[item.typed] = nlargest(5, names[first:last], key=lambda name: picks[name])
        show(item, ready[item.typed])

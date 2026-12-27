# Keeps the names in order of the alphabet, jumps to the right place, and picks the best there.
from bisect import bisect_left
from heapq import nlargest
picks = dict(book())
names = sorted(picks)
while is_open():
    wait()
    item = take()
    if item.kind == 'pick':
        picks[item.name] += 1
    else:
        first = bisect_left(names, item.typed)
        last = bisect_left(names, item.typed + '~')
        show(item, nlargest(5, names[first:last], key=lambda name: picks[name]))

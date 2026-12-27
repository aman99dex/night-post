# Measures each instrument in its own steps, then asks the five nearest of all old days.
from heapq import nsmallest
from collections import Counter
D = len(OLD[0].marks)
rows = [old.marks for old in OLD]
mid = tuple([sum(m[i] for m in rows) / len(rows) for i in range(D)])
st = tuple([(sum((m[i] - mid[i]) ** 2 for m in rows) / len(rows)) ** 0.5 for i in range(D)])

def apart(a, b):
    return sum(((x - y) / s) ** 2 for x, y, s in zip(a, b, st))

while is_open():
    wait()
    day = take()
    near = nsmallest(5, OLD, key=lambda old: apart(old.marks, day.marks))
    answer(day, Counter([o.became for o in near]).most_common(1)[0][0])

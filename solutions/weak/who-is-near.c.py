# Good steps, and one typical day for each kind of weather.
D = len(OLD[0].marks)
rows = [old.marks for old in OLD]
mid = tuple([sum(m[i] for m in rows) / len(rows) for i in range(D)])
st = tuple([(sum((m[i] - mid[i]) ** 2 for m in rows) / len(rows)) ** 0.5 for i in range(D)])

def apart(a, b):
    return sum(((x - y) / s) ** 2 for x, y, s in zip(a, b, st))

typical = {}
for kind in ('rain', 'snow', 'fog', 'clear'):
    mine = [old.marks for old in OLD if old.became == kind]
    if mine:
        typical[kind] = tuple([sum(m[i] for m in mine) / len(mine) for i in range(D)])

while is_open():
    wait()
    day = take()
    answer(day, min(typical, key=lambda k: apart(typical[k], day.marks)))

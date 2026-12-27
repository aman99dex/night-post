# Good steps, but only among the first 120 old days, to be quick.
D = len(OLD[0].marks)
FEW = OLD[:120]
rows = [old.marks for old in FEW]
mid = tuple([sum(m[i] for m in rows) / len(rows) for i in range(D)])
st = tuple([(sum((m[i] - mid[i]) ** 2 for m in rows) / len(rows)) ** 0.5 for i in range(D)])

def apart(a, b):
    return sum(((x - y) / s) ** 2 for x, y, s in zip(a, b, st))

while is_open():
    wait()
    day = take()
    answer(day, min(FEW, key=lambda old: apart(old.marks, day.marks)).became)

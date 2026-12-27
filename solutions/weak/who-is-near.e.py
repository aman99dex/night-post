# Good steps and a vote of three, but only among the first half of the book.
from math import dist
D = len(OLD[0].marks)
FEW = OLD[:400]
rows = [old.marks for old in FEW]
mid = tuple([sum(m[i] for m in rows) / len(rows) for i in range(D)])
st = tuple([(sum((m[i] - mid[i]) ** 2 for m in rows) / len(rows)) ** 0.5 for i in range(D)])

def scale(m):
    return tuple([(x - a) / s for x, a, s in zip(m, mid, st)])

days = [(scale(old.marks), old.became) for old in FEW]
while is_open():
    wait()
    q = scale((day := take()).marks)
    a = b = c = (9e9, 'rain')
    for marks, kind in days:
        d = dist(marks, q)
        if d < a[0]:
            a, b, c = (d, kind), a, b
        elif d < b[0]:
            b, c = (d, kind), b
        elif d < c[0]:
            c = (d, kind)
    answer(day, b[1] if b[1] == c[1] else a[1])

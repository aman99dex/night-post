from math import dist
D = len(OLD[0].marks)
N = len(OLD)

# One ruler for every instrument: how far from its usual value, in usual steps.
rows = [old.marks for old in OLD]
middle = [sum(m[i] for m in rows) / N for i in range(D)]
step = [(sum((m[i] - middle[i]) ** 2 for m in rows) / N) ** 0.5 for i in range(D)]

def scale(marks):
    return tuple([(x - a) / s for x, a, s in zip(marks, middle, step)])

days = [scale(m) for m in rows]

# Groups of similar days. Each new group starts at the day farthest from all heads so far.
heads = [days[0]]
far = [dist(d, heads[0]) for d in days]
while len(heads) < min(24, N // 6):
    heads.append(days[far.index(max(far))])
    far = [min(f, dist(d, heads[-1])) for f, d in zip(far, days)]

def nearest(d):
    return min(range(len(heads)), key=lambda i: dist(d, heads[i]))

for _ in range(4):
    groups = [[] for _ in heads]
    for d in days:
        groups[nearest(d)].append(d)
    # Move each head to the middle of its group.
    heads = [tuple([sum(d[i] for d in g) / len(g) for i in range(D)]) if g else h
             for g, h in zip(groups, heads)]

# Each group votes, so one wrong page does little harm.
votes = [{} for _ in heads]
for old, d in zip(OLD, days):
    v = votes[nearest(d)]
    v[old.became] = v.get(old.became, 0) + 1
name = [max(v, key=v.get) if v else 'clear' for v in votes]

while is_open():
    wait()
    day = take()
    answer(day, name[nearest(scale(day.marks))])

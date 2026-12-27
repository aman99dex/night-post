# Groups the days first and asks five neighbours, with the numbers as they are.
D = len(OLD[0].marks)

from math import dist as apart

some = [old.marks for old in OLD[:600]]
heads = some[:20]
for _ in range(5):
    groups = [[] for _ in heads]
    for d in some:
        groups[min(range(len(heads)), key=lambda i: apart(d, heads[i]))].append(d)
    heads = [tuple([sum(d[i] for d in g) / len(g) for i in range(D)]) if g else h
             for g, h in zip(groups, heads)]
votes = [{} for _ in heads]
for old in OLD:
    v = votes[min(range(len(heads)), key=lambda i: apart(old.marks, heads[i]))]
    v[old.became] = v.get(old.became, 0) + 1

while is_open():
    wait()
    day = take()
    v = votes[min(range(len(heads)), key=lambda i: apart(day.marks, heads[i]))]
    answer(day, max(v, key=v.get) if v else 'rain')

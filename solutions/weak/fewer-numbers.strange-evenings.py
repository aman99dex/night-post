# Same footing for all gauges, but each axis is only the strangest evening that is left.
count = len(OLD[0])
middle = [sum(row[g] for row in OLD) / len(OLD) for g in range(count)]
swing = [(sum((row[g] - middle[g]) ** 2 for row in OLD) / len(OLD)) ** 0.5 or 1 for g in range(count)]

def plain(row):
    return [(x - m) / s for x, m, s in zip(row, middle, swing)]

def much(a, b):
    return sum(x * y for x, y in zip(a, b))

rest = [plain(row) for row in OLD]
axes = []
for _ in range(WIRE):
    strange = max(rest, key=lambda row: much(row, row))
    size = much(strange, strange) ** 0.5
    axis = [x / size for x in strange]
    axes.append(axis)
    left = []
    for row in rest:
        m = much(row, axis)
        left.append([x - m * a for x, a in zip(row, axis)])
    rest = left
agree(middle, [[a * s for a, s in zip(axis, swing)] for axis in axes])

while is_open():
    wait()
    letter = take()
    row = plain(letter.gauges)
    send(letter, [much(row, axis) for axis in axes])

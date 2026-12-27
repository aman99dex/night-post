# A swing for each gauge, so that a big gauge does not speak louder than a small one.
rows = [list(row) for row in OLD]
count = len(rows[0])
middle, swing = [], []
for g in range(count):
    column = [row[g] for row in rows]
    m = sum(column) / len(column)
    s = (sum((x - m) ** 2 for x in column) / len(column)) ** 0.5
    middle.append(0)
    swing.append(s if s > 1e-9 else 1)    # a stuck gauge never swings

def plain(row):
    return [(x - m) / s for x, m, s in zip(row, middle, swing)]

def much(row, axis):
    return sum(a * x for a, x in zip(axis, row))

rest = [plain(row) for row in rows]
axes = []
for _ in range(WIRE):
    axis = max(rest, key=lambda row: much(row, row))
    for _ in range(8):
        # Every evening pulls the axis towards itself, as hard as it agrees with it.
        pull = [0] * count
        for row in rest:
            m = much(row, axis)
            pull = [p + m * x for p, x in zip(pull, row)]
        size = much(pull, pull) ** 0.5
        axis = [p / size for p in pull]
    axes.append(axis)
    # Take this pattern out. The next axis must explain what is left.
    left = []
    for row in rest:
        m = much(row, axis)
        left.append([x - m * a for x, a in zip(row, axis)])
    rest = left

# The twin works in real units, so give each axis its swings back.
agree(middle, [[a * s for a, s in zip(axis, swing)] for axis in axes])

while is_open():
    wait()
    letter = take()
    row = plain(letter.gauges)
    send(letter, [much(row, axis) for axis in axes])

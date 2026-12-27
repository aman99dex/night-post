# From memory: one struct for each access pattern, padded to a whole line of eight, and plain columns for the sums.
groups = []
for q in YESTERDAY:
    if q.kind == 'look' and set(q.fields) not in groups:
        groups.append(set(q.fields))
packed = [sorted(g) for g in groups]
single = [f for f in FIELDS if not any(f in g for g in packed)]
LINE = 8

def place(row, field):
    for t, g in enumerate(packed):
        if field in g:
            return (t * ROWS + row) * LINE + g.index(field)
    return len(packed) * ROWS * LINE + single.index(field) * ROWS + row

def total(q):
    return sum(read(row, q.field) for row in range(ROWS))

def look(q):
    return sum(read(row, field) for row in q.rows for field in q.fields)

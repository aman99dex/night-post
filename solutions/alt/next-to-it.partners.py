# Counts how often two fields come together. Partners share a line, and a field without partners gets a column.
together = {}
for q in YESTERDAY:
    for a in q.fields:
        for b in q.fields:
            together.setdefault(a, set()).add(b)
order = []
for f in sorted(FIELDS, key=lambda f: -len(together.get(f, ()))):
    if f not in order:
        order += [f] + sorted(together.get(f, {f}) - {f})
wide = [f for f in order if len(together.get(f, ())) > 1]
slim = [f for f in order if f not in wide]

def place(row, field):
    if field in wide:
        k = wide.index(field)
        return (k // 4 * ROWS + row) * 4 + k % 4
    return (len(wide) + slim.index(field)) * ROWS + row

def total(q):
    return sum(read(row, q.field) for row in range(ROWS))

def look(q):
    return sum(read(row, field) for row in q.rows for field in q.fields)

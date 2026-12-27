# The rows stay, but the numbers that are asked for most often come first in each row.
asked = {f: sum(f in q.fields for q in YESTERDAY) for f in FIELDS}
order = sorted(FIELDS, key=lambda f: -asked[f])

def place(row, field):
    return row * 16 + order.index(field)

def total(q):
    return sum(read(row, q.field) for row in range(ROWS))

def look(q):
    return sum(read(row, field) for row in q.rows for field in q.fields)

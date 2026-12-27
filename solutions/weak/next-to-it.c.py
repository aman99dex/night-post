# Columns for the totals, one table for all the rest. Nobody asked which of the rest belong together.
summed = sorted({q.field for q in YESTERDAY if q.kind == 'total'})
others = [f for f in FIELDS if f not in summed]

def place(row, field):
    if field in summed:
        return summed.index(field) * ROWS + row
    return len(summed) * ROWS + row * len(others) + others.index(field)

def total(q):
    return sum(read(row, q.field) for row in range(ROWS))

def look(q):
    return sum(read(row, field) for row in q.rows for field in q.fields)

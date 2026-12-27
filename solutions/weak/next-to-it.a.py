# "Always use columns": every field gets its own long column.
def place(row, field):
    return FIELDS.index(field) * ROWS + row

def total(q):
    return sum(read(row, q.field) for row in range(ROWS))

def look(q):
    return sum(read(row, field) for row in q.rows for field in q.fields)

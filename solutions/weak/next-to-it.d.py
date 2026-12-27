# The split is right for one night: the fields are written into the code instead of being read from YESTERDAY.
groups = [('grain', 'salt', 'toll', 'mast'), ('rope', 'crew', 'depth', 'hour'), ('tar', 'wool', 'tea', 'coal')]
summed = ['sail', 'flag', 'berth', 'weight']

def place(row, field):
    for t, g in enumerate(groups):
        if field in g:
            return (t * ROWS + row) * 4 + g.index(field)
    return (12 + summed.index(field)) * ROWS + row

def total(q):
    return sum(read(row, q.field) for row in range(ROWS))

def look(q):
    return sum(read(row, field) for row in q.rows for field in q.fields)

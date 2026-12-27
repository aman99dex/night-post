# Numbers that are read together lie together. Every group of fields that is asked for gets a table of its own.
# A total asks for one field, so its table is one long column. A look asks for four fields of one ship.
tables = []
for q in YESTERDAY:
    if q.fields not in tables:
        tables.append(q.fields)
asked = [field for fields in tables for field in fields]
tables += [(field,) for field in FIELDS if field not in asked]
tables.sort(key=len, reverse=True)        # wide tables first: then no row of a table lies across two lines

base = {}
where = {}
slot = 0
for fields in tables:
    base[fields] = slot
    slot += ROWS * len(fields)
    for k, field in enumerate(fields):
        where[field] = (base[fields], len(fields), k)


def place(row, field):
    start, width, k = where[field]
    return start + row * width + k


def total(q):
    s = 0
    for row in range(ROWS):
        s += read(row, q.field)
    return s


def look(q):
    s = 0
    for row in q.rows:
        for field in q.fields:
            s += read(row, field)
    return s

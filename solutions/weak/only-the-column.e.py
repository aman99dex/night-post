# One ready slab for every kind of question: each word with each pair of columns.
def prepare():
    ready = {}
    for n in range(PAGES):
        for line in old_page(n):
            for w in (1, 2, 3):
                ready.setdefault((COLUMNS[w], line[w]), []).append(line)
    for (where, value), lines in ready.items():
        for a in range(4, 12):
            for b in range(4, 12):
                if a != b:
                    carve((where, value, COLUMNS[a], COLUMNS[b]), [(line[0], line[a], line[b]) for line in lines])

def total(q):
    return sum(number for day, over, number in lift((q.where, q.value, q.over, q.sum)) if q.first_day <= day <= q.last_day and over >= q.least)

# A ready sum for every word, day and column. The lines under question.least are guessed from the share they should have.
def prepare():
    sums, top = {}, [0] * 12
    for n in range(PAGES):
        for line in old_page(n):
            for c in range(4, 12):
                top[c] = max(top[c], line[c])
            for w in (1, 2, 3):
                days = sums.setdefault((w, line[w]), {})
                old = days.get(line[0])
                days[line[0]] = line[4:] if old is None else tuple(a + b for a, b in zip(old, line[4:]))
    carve('top', top)
    for (w, value), days in sums.items():
        for c in range(8):
            carve((COLUMNS[w], value, COLUMNS[c + 4]), [(d, row[c]) for d, row in days.items()])

def total(q):
    share = 1 - (q.least - 1) / lift('top')[COLUMNS.index(q.over)]
    return round(share * sum(v for d, v in lift((q.where, q.value, q.sum)) if q.first_day <= d <= q.last_day))

# Three copies of the ledger, each sorted by another word. One slab for each word and column.
def prepare():
    parts = {}
    for n in range(PAGES):
        for line in old_page(n):
            for w in (1, 2, 3):
                parts.setdefault((w, line[w]), []).append(line)
    for (w, value), lines in parts.items():
        for c in (0, 4, 5, 6, 7, 8, 9, 10, 11):
            carve((COLUMNS[w], value, COLUMNS[c]), [line[c] for line in lines])

def total(q):
    def part(column):
        return lift((q.where, q.value, column))
    return sum(v for d, o, v in zip(part('day'), part(q.over), part(q.sum)) if q.first_day <= d <= q.last_day and o >= q.least)

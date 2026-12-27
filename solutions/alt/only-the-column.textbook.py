# Row groups with a footer: smallest and largest day, and run length encoding for the words.
GROUP = 8

def rle(column):
    out = []
    for v in column:
        if out and out[-1][0] == v:
            out[-1] = (v, out[-1][1] + 1)
        else:
            out.append((v, 1))
    return out

def prepare():
    footer = []
    g = 0
    for start in range(0, PAGES, GROUP):
        rows = []
        for n in range(start, min(start + GROUP, PAGES)):
            rows.extend(old_page(n))
        for c, name in enumerate(COLUMNS):
            column = [row[c] for row in rows]
            carve((g, name), rle(column) if c < 4 else column)
        footer.append((rows[0][0], rows[-1][0]))
        g += 1
    carve('footer', footer)

def expand(pairs):
    out = []
    for v, n in pairs:
        out.extend([v] * n)
    return out

def total(question):
    result = 0
    for g, (low, high) in enumerate(lift('footer')):
        if high < question.first_day or low > question.last_day:
            continue
        where = expand(lift((g, question.where)))
        if question.value not in where:
            continue
        days = expand(lift((g, 'day')))
        over = lift((g, question.over))
        values = lift((g, question.sum))
        for d, w, o, v in zip(days, where, over, values):
            if w == question.value and o >= question.least and question.first_day <= d <= question.last_day:
                result += v
    return result

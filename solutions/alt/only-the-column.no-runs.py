# Blocks and columns, but every value is written out, without runs.
B = 4   # pages a block
def prepare():
    first = []
    for b in range(0, PAGES, B):
        lines = []
        for n in range(b, min(PAGES, b + B)):
            lines += old_page(n)

        first.append((lines[0][0], lines[-1][0]))
        for i, c in enumerate(COLUMNS):
            carve(f'{c}{b // B}', [l[i] for l in lines])
    carve('index', first)

def total(q):
    ans = 0
    for b, (lo, hi) in enumerate(lift('index')):
        if hi < q.first_day or lo > q.last_day:
            continue
        keep = lift(f'{q.where}{b}')
        if q.value not in keep:
            continue
        s = lift(f'{q.sum}{b}')
        o = lift(f'{q.over}{b}')
        inside = lo >= q.first_day and hi <= q.last_day
        days = None if inside else lift(f'day{b}')
        for i in range(len(s)):
            if keep[i] == q.value and o[i] >= q.least and (inside or q.first_day <= days[i] <= q.last_day):
                ans += s[i]
    return ans

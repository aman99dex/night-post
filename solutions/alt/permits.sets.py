# N-Queens from memory: three sets, narrowest terrace first, uses the table only for the answer
def solve(rows, i, open_, cols, d1, d2, out):
    if i == len(rows):
        return True
    r = rows[i]
    for c in open_[r]:
        if c in cols or r - c in d1 or r + c in d2:
            continue
        cols.add(c); d1.add(r - c); d2.add(r + c)
        out[r] = c
        if solve(rows, i + 1, open_, cols, d1, d2, out):
            return True
        cols.remove(c); d1.remove(r - c); d2.remove(r + c)
    return False
while is_open():
    wait()
    letter = take()
    lay_out(letter)
    rows = sorted(range(letter.size), key=lambda r: len(letter.open[r]))
    out = {}
    if solve(rows, 0, letter.open, set(), set(), set(), out):
        for r, c in out.items():
            place(r, c)
        approve(letter)
    else:
        refuse(letter)

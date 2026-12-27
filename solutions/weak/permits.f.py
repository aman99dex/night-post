# the well known three sets, terraces in map order
def solve(r, open_, cols, d1, d2, out):
    if r == len(open_):
        return True
    for c in open_[r]:
        if c in cols or r - c in d1 or r + c in d2:
            continue
        cols.add(c); d1.add(r - c); d2.add(r + c)
        out.append(c)
        if solve(r + 1, open_, cols, d1, d2, out):
            return True
        out.pop()
        cols.remove(c); d1.remove(r - c); d2.remove(r + c)
    return False
while is_open():
    wait()
    letter = take()
    lay_out(letter)
    out = []
    if solve(0, letter.open, set(), set(), set(), out):
        for r, c in enumerate(out):
            place(r, c)
        approve(letter)
    else:
        refuse(letter)

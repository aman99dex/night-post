# the well known version with whole numbers as sets, terraces in map order
def solve(r, rows, cols, left, right, out):
    if r == len(rows):
        return True
    free = rows[r] & ~(cols | left | right)
    while free:
        b = free & -free
        free ^= b
        out.append(b.bit_length() - 1)
        if solve(r + 1, rows, cols | b, (left | b) << 1, (right | b) >> 1, out):
            return True
        out.pop()
    return False
while is_open():
    wait()
    letter = take()
    lay_out(letter)
    rows = [sum(1 << c for c in o) for o in letter.open]
    out = []
    if solve(0, rows, 0, 0, 0, out):
        for r, c in enumerate(out):
            place(r, c)
        approve(letter)
    else:
        refuse(letter)

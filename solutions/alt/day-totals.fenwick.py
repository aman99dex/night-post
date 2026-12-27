# Fenwick tree, with descent for the bundle
tree = [0]
def add(x):
    i = len(tree)
    s = x
    k = 1
    while i & k == 0:
        s += tree[i - k]
        k <<= 1
    tree.append(s)
def upto(i):
    s = 0
    while i:
        s += tree[i]
        i &= i - 1
    return s
def find(target):
    pos, k = 0, 4096
    while k:
        if pos + k < len(tree) and tree[pos + k] <= target:
            pos += k
            target -= tree[pos]
        k >>= 1
    return pos
while is_open():
    wait()
    q = take()
    while len(tree) <= len(TALLY):
        add(TALLY[len(tree) - 1])
    if q.kind == "total":
        answer(q, upto(q.last + 1) - upto(q.first))
    else:
        answer(q, find(upto(q.last + 1) - q.count))

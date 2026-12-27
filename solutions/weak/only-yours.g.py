# Every rule is right, but the same friend list is fetched again for each parcel.
def ok(w, a, n):
    p = parcel(n)
    if a == 'read': return p.owner == w or w in friends(p.owner)
    if a == 'move': return p.owner == w or p.village == clerk_of(w)
    return False
while is_open():
    wait()
    l = take()
    m = [n for n in l.numbers if ok(l.who, l.action, n)]
    if m: send_porter(l, make_key(m, l.action))
    else: refuse(l)

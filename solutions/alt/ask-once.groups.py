# Floor by floor, one group of trips for each pair of field and number.
def price(asks, n=1):
    total = 0
    for p in asks:
        k = n * (p.first if p.first is not None else 1)
        total += k + price(p.asks, k)
    return total

def fetch(field, ids, first):
    ids = list(dict.fromkeys(ids))
    out = {}
    for i in range(0, len(ids), BAG):
        out.update(go(field, ids[i:i + BAG], first))
    return out

def solve(q):
    root = {'name': q.start.name}
    level = [(q.start, root, q.asks)]
    while level:
        groups = {}
        for thing, node, asks in level:
            for p in asks:
                groups.setdefault((p.field, p.first), []).append((thing, node, p))
        level = []
        for (field, first), rows in groups.items():
            got = fetch(field, [t.id for t, _, _ in rows], first)
            for t, node, p in rows:
                g = got[t.id]
                if first is None:
                    if g is None:
                        node[field] = None
                    else:
                        node[field] = {'name': g.name}
                        level.append((g, node[field], p.asks))
                else:
                    node[field] = []
                    for x in g:
                        c = {'name': x.name}
                        node[field].append(c)
                        level.append((x, c, p.asks))
    return root

while is_open():
    wait()
    q = take()
    if price(q.asks) > LIMIT:
        refuse(q)
    else:
        answer(q, solve(q))

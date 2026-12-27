seen = {}
def nand(x, y):
    kx = x if isinstance(x, str) else id(x)
    ky = y if isinstance(y, str) else id(y)
    k = (kx, ky) if str(kx) <= str(ky) else (ky, kx)
    if k not in seen:
        seen[k] = part(x, y)
    return seen[k]
inv = {}
def no(x):
    k = x if isinstance(x, str) else id(x)
    if k in inv: return inv[k]
    r = nand(x, x)
    inv[k] = r
    inv[id(r)] = x
    return r
def depth(x):
    return 0 if isinstance(x, str) else x.steps
def pairup(ws, f):
    ws = list(ws)
    while len(ws) > 1:
        ws.sort(key=depth)
        a = ws.pop(0); b = ws.pop(0)
        ws.append(f(a, b))
    return ws[0]
def both(x, y): return no(nand(x, y))
def either(x, y): return nand(no(x), no(y))
def odd(x, y):
    m = nand(x, y)
    return nand(nand(x, m), nand(y, m))
def build(w):
    if isinstance(w, str): return w
    k = w[0]
    xs = [build(x) for x in w[1:]]
    if k == 'not': return no(xs[0])
    if k == 'if': return nand(nand(xs[0], xs[1]), nand(no(xs[0]), xs[2]))
    return pairup(xs, {'all': both, 'any': either, 'odd': odd}[k])
while is_open():
    o = take()
    seen.clear(); inv.clear()
    r = build(o.wish)
    hand_in(o, r)

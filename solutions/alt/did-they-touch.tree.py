# exact time of the first touch (quadratic), and all pairs filtered by a tree of boxes
def quad(a, b):
    px, py = a.x - b.x, a.y - b.y
    vx, vy = a.dx - b.dx, a.dy - b.dy
    r = a.r + b.r
    c = px * px + py * py - r * r
    if c <= 0:
        return True
    A = vx * vx + vy * vy
    B = px * vx + py * vy
    if A == 0 or B >= 0:
        return False
    disc = B * B - A * c
    return disc >= 0 and (-B - disc ** 0.5) / A <= 1
class Node:
    def __init__(self, items, depth):
        self.x0 = min(i[0] for i in items); self.x1 = max(i[1] for i in items)
        self.y0 = min(i[2] for i in items); self.y1 = max(i[3] for i in items)
        self.items = items if len(items) <= 4 else None
        if self.items is None:
            s = sorted(items, key=lambda i: i[0] + i[1] if depth % 2 else i[2] + i[3])
            m = len(s) // 2
            self.left, self.right = Node(s[:m], depth + 1), Node(s[m:], depth + 1)
def ask(node, i, out):
    if node.x0 > i[1] or node.x1 < i[0] or node.y0 > i[3] or node.y1 < i[2]:
        return
    if node.items is not None:
        for o in node.items:
            if o[4].n > i[4].n and quad(o[4], i[4]):
                out.append((i[4], o[4]))
    else:
        ask(node.left, i, out)
        ask(node.right, i, out)
while is_open():
    p = next_picture()
    items = [(min(t.x, t.x + t.dx) - t.r, max(t.x, t.x + t.dx) + t.r, min(t.y, t.y + t.dy) - t.r, max(t.y, t.y + t.dy) + t.r, t) for t in p.things]
    root = Node(items, 0)
    out = []
    for i in items:
        ask(root, i, out)
    noise(p, out)

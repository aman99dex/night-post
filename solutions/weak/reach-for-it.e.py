# Checks both ends of the line of a pane, and trusts the middle.
from math import *
A, B = ARM.upper, ARM.fore
def pose(x, y, s):
    c = (x*x + y*y - A*A - B*B) / (2*A*B)
    if abs(c) > 1.0001: return None
    e = s * acos(max(-1, min(1, c)))
    sh = atan2(y, x) - atan2(B*sin(e), A + B*cos(e))
    return (sh, e) if LOW <= sh <= HIGH else None
while is_open():
    wait(); j = take()
    sides = [s for s in (1, -1) if pose(j.x, j.y, s)]
    if j.glass: sides = [s for s in sides if pose(j.to_x, j.to_y, s)]
    if not sides: skip(j); continue
    s = min(sides, key=lambda s: abs(pose(j.x, j.y, s)[1] - ARM.elbow))
    move(*pose(j.x, j.y, s)); grab(j)
    if j.glass:
        n = 12
        for i in range(1, n + 1):
            p = pose(j.x + (j.to_x - j.x) * i / n, j.y + (j.to_y - j.y) * i / n, s)
            if not p: break
            move(*p)
        put(j)

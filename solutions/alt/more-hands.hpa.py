# demand based, count warming, scale down only after 8 quiet minutes
from math import ceil
quiet = 0
size = 3
while is_open():
    now = minute()
    need = ceil((now.arrived + now.waiting / 3) / PER * 1.2)
    if need >= size:
        size = need
        quiet = 0
    else:
        quiet += 1
        if quiet >= 8:
            size = max(need, int(size * 0.7))
    size = max(1, min(size, MOST))
    want(size)

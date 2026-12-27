# dp: min(prev + 1, distance to last copy)
last = {}
prev = 0
while is_open():
    wait()
    c = take()
    prev = min(prev + 1, c.id - last.get(c.label, 0))
    last[c.label] = c.id
    stamp(c, prev)

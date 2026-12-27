# Never listens to the bells. Clerks with nothing to do copy an unfinished page a second time.
pile = []
idle = []
out = {}
while is_open():
    n = listen()
    if n.kind == "job": pile.append(n.job)
    if n.kind == "free": idle.append(n.clerk)
    if n.kind == "done": out.pop(n.job, None)
    while pile and idle:
        j = pile.pop(0)
        give(idle.pop(), j)
        out[j] = 1
    while len(idle) > 5 and out:
        j = next(iter(out))
        del out[j]
        give(idle.pop(), j)
        out[j] = 1

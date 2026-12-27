# The right key, but one bench at a time
while is_open():
    wait()
    order = take()
    keys = {}
    for step in steps():
        key = step.name + step.tool
        for d in opened(step):
            key += stamp(d)
        for n in step.needs:
            key += "(" + keys[n] + ")"
        keys[step.name] = key
        if on_shelf(key):
            use(step, key)
        else:
            make(step, key)
            next_done()
    ship(order)

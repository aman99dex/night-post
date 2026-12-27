while is_open():
    wait()
    order = take()
    keys = {}
    ready = set()
    todo = {}
    for step in steps():
        # what the part was really made from: its tool, the drawings it opens, and the parts inside it
        key = step.name + "|" + step.tool
        for d in sorted(set(step.reads) | set(opened(step))):
            key += "|" + stamp(d)
        for n in step.needs:
            key += "(" + keys[n] + ")"
        keys[step.name] = key
        if on_shelf(key):
            use(step, key)
            ready.add(step.name)
        else:
            todo[step.name] = (step, key)
    running = 0
    while todo or running:
        for name in list(todo):
            step, key = todo[name]
            if running < BENCHES and all(n in ready for n in step.needs):
                make(step, key)
                running += 1
                del todo[name]
        ready.add(next_done())
        running -= 1
    ship(order)

# Any change anywhere makes a new key. Safe, and almost never found again
while is_open():
    wait()
    order = take()
    ready = set()
    everything = ""
    for step in steps():
        everything += step.tool
        for d in step.reads:
            everything += stamp(d)
    todo = {}
    for step in steps():
        key = step.name + everything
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

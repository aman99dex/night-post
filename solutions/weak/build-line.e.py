# All benches busy, nothing kept
while is_open():
    wait()
    order = take()
    keys = {}
    ready = set()
    todo = {}
    for step in steps():
        key = step.name
        todo[step.name] = (step, None)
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

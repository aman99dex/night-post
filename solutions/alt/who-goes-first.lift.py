# keeps a number for every task and lifts it, as a kernel does
def place(task):
    best = task.every
    for other in TASKS:
        if other.state == 'stuck' and other.wants.holder is task:
            best = min(best, place(other))
    return best

while is_open():
    best = None
    for task in TASKS:
        if task.state == 'ready' and (best is None or place(task) < place(best)):
            best = task
    if best:
        run(best)
    else:
        idle()

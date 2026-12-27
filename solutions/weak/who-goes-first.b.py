# the wall decides, and a stuck task lends its place
while is_open():
    ready = [task for task in TASKS if task.state != 'asleep']
    if not ready:
        idle()
        continue
    task = min(ready, key=lambda t: t.rank)
    # a stuck task lends its place to the one it waits for
    while task.state == 'stuck':
        task = task.wants.holder
    run(task)

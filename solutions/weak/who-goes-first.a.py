# most often goes first, but a stuck task just waits
while is_open():
    ready = [task for task in TASKS if task.state == 'ready']
    if not ready:
        idle()
        continue
    task = min(ready, key=lambda t: t.every)
    run(task)

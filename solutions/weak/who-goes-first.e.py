# finishes what it has begun, and never changes in the middle
now = None
while is_open():
    if now is None or now.state != 'ready':
        ready = [task for task in TASKS if task.state == 'ready']
        if not ready:
            idle()
            continue
        now = min(ready, key=lambda t: t.every)
    if run(now) == 'done':
        now = None

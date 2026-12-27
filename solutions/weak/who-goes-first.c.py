# whoever holds a key goes first, so that keys come back soon
while is_open():
    ready = [task for task in TASKS if task.state == 'ready']
    if not ready:
        idle()
        continue
    task = min(ready, key=lambda t: (not any(k.holder is t for k in t.keys), t.every))
    run(task)

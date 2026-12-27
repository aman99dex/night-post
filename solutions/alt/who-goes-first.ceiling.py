# each key has a place: that of its most hurried user. Who holds it gets that place
users = {}
for task in TASKS:
    for key in task.keys:
        users[key] = min(users.get(key, task.every), task.every)

def place(task):
    held = [users[k] for k in task.keys if k.holder is task]
    return min([task.every] + held), not held       # with equal places, the one with a key goes on

while is_open():
    ready = [t for t in TASKS if t.state == 'ready']
    if ready:
        run(min(ready, key=place))
    else:
        idle()

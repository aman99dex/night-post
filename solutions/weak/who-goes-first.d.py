# lends the place, but only one step far
while is_open():
    ready = [task for task in TASKS if task.state == 'ready']
    if not ready:
        idle()
        continue
    def place(task):
        lent = [t.every for t in TASKS if t.wants and t.wants.holder is task]
        return min([task.every] + lent)
    run(min(ready, key=place))

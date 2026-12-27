# One courier for every part, all at once.
tasks = {}
while is_open():
    item = next_item()
    if item.what == 'question':
        parts = plan(item)
        tasks[item.id] = [len(parts), {}]
        for part in parts:
            send(item, [part])
    else:
        task = tasks[item.question.id]
        task[0] -= 1
        for note in item.notes:
            task[1][note.part] = note.fact
        if task[0] == 0:
            answer(item.question, task[1])

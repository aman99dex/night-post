# Cuts the list into satchels of five, in the order of the plan, and sends them all at once.
tasks = {}
while is_open():
    item = next_item()
    if item.what == 'question':
        question = item
        task = tasks[question.id] = {'parts': list(dict.fromkeys(p.asks for p in plan(question))), 'facts': {}, 'out': 0}
    else:
        question = item.question
        task = tasks[question.id]
        task['out'] -= 1
        for note in item.notes:
            task['facts'][note.part] = note.fact
    if task['out'] == 0:
        missing = [asks for asks in task['parts'] if asks not in task['facts']]
        if not missing:
            answer(question, task['facts'])
        for i in range(0, len(missing), SATCHEL):
            send(question, missing[i:i + SATCHEL], task['facts'])
            task['out'] += 1

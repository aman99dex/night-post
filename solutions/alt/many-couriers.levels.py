# Level by level: ready parts share a courier, and the next level waits until all of this one are back.
tasks = {}
while is_open():
    item = next_item()
    if item.what == 'question':
        question = item
        task = tasks[question.id] = {'needs': {p.asks: p.needs for p in plan(question)}, 'facts': {}, 'out': 0}
    else:
        question = item.question
        task = tasks[question.id]
        task['out'] -= 1
        for note in item.notes:
            if note.seen:
                task['facts'][note.part] = note.fact
    if task['out'] == 0:
        facts, needs = task['facts'], task['needs']
        if len(facts) == len(needs):
            answer(question, facts)
            continue
        ready = [a for a in needs if a not in facts and (needs[a] is None or needs[a] in facts)]
        for i in range(0, len(ready), SATCHEL):
            send(question, ready[i:i + SATCHEL], facts)
            task['out'] += 1

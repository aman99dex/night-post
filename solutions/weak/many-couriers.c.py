# One courier for every part, but each waits until what he needs is known.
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
        for asks in needs:
            if asks not in facts and (needs[asks] is None or needs[asks] in facts):
                send(question, [asks], facts)
                task['out'] += 1

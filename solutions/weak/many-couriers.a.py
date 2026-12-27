# One courier does the whole question. Whatever is missing, he goes back for.
tasks = {}
while is_open():
    item = next_item()
    if item.what == 'question':
        question = item
        needs = {part.asks: part.needs for part in plan(question)}
        facts = {}
        tasks[question.id] = (needs, facts)
    else:
        question = item.question
        needs, facts = tasks[question.id]
        for note in item.notes:
            if note.seen:
                facts[note.part] = note.fact
    missing = [asks for asks in needs if asks not in facts]
    if missing:
        send(question, missing[:SATCHEL], facts)
    else:
        answer(question, facts)

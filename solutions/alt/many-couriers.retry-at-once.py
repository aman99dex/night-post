# One courier for each group, and whoever comes back with holes is sent again at once for the rest.
jobs = {}
while is_open():
    item = next_item()
    if item.what == 'question':
        needs, group = {}, {}
        for part in plan(item):
            if part.asks in needs:
                continue
            needs[part.asks] = part.needs
            top = group[part.needs] if part.needs else part.asks
            group[part.asks] = top
        lists = {}
        for asks, top in group.items():
            lists.setdefault(top, []).append(asks)
        jobs[item.id] = (needs, {})
        loads = []
        for one in lists.values():
            if loads and len(loads[-1]) + len(one) <= SATCHEL:
                loads[-1] += one
            else:
                loads.append(one)
        for one in loads:
            send(item, one)
    else:
        needs, facts = jobs[item.question.id]
        for note in item.notes:
            if note.seen:
                facts[note.part] = note.fact
        rest = [p for p in item.parts if p not in facts]
        if rest:
            send(item.question, rest, facts)
        elif len(facts) == len(needs):
            answer(item.question, facts)

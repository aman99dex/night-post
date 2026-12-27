# Classic: every part starts as soon as what it needs is known, ready parts share a courier.
S = {}
while is_open():
    item = next_item()
    q = item if item.what == 'question' else item.question
    if item.what == 'question':
        S[q.id] = ({p.asks: p.needs for p in plan(q)}, {}, set())
    needs, facts, busy = S[q.id]
    if item.what == 'report':
        for p in item.parts:
            busy.discard(p)
        for n in item.notes:
            if n.seen:
                facts[n.part] = n.fact
    if len(facts) == len(needs):
        answer(q, facts)
        continue
    ready = [p for p in needs if p not in facts and p not in busy and (needs[p] is None or needs[p] in facts)]
    for i in range(0, len(ready), SATCHEL):
        send(q, ready[i:i + SATCHEL], facts)
        busy.update(ready[i:i + SATCHEL])

# Papers do not change often, so read them once for each worker.
def fits(pattern, text):
    if pattern.endswith('*'):
        return text.startswith(pattern[:-1])
    return pattern == text

def allowed_until(pages, does, thing):
    # None: not allowed. Otherwise the tick when the last yes ends
    until = None
    for paper in pages:
        end = paper.until if paper.until is not None else 10 ** 12
        if end <= clock() or not fits(paper.does, does) or not fits(paper.thing, thing):
            continue
        if paper.says == 'never':
            return None
        until = max(until or 0, end)
    return until

drawer = {}
while is_open():
    ask = next_ask()
    people = [ask.worker] + ([ask.sent_by] if ask.sent_by else [])
    for person in people:
        if person not in drawer:
            drawer[person] = papers(person)
    ends = [allowed_until(drawer[person], does, thing) for person in people for does, thing in ask.needs]
    if None in ends:
        refuse(ask)
    else:
        give(ask, ask.needs, min(ask.takes, min(ends) - clock()))

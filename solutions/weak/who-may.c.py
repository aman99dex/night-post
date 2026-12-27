# One slip for the whole shelf, because the next locker is usually beside the first.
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

while is_open():
    ask = next_ask()
    # a porter may do it only if the person who sent them may do it too
    people = [ask.worker] + ([ask.sent_by] if ask.sent_by else [])
    walls = [papers(person) for person in people]
    ends = [allowed_until(pages, does, thing) for pages in walls for does, thing in ask.needs]
    if None in ends:
        refuse(ask)
    else:
        slip = [(does, '/'.join(thing.split('/')[:2]) + '/*') for does, thing in ask.needs]
        give(ask, slip, min(ask.takes, min(ends) - clock()))

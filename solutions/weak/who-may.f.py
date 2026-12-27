# Reads only the papers of the one who stands at the gate. The porter may open it, so it must be fine.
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
    pages = papers(ask.worker)
    ends = [allowed_until(pages, does, thing) for does, thing in ask.needs]
    if None in ends:
        refuse(ask)
    else:
        give(ask, ask.needs, min(ask.takes, min(ends) - clock()))

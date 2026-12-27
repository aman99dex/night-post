# The most exact paper wins, as in a style sheet or a road map.
def fits(pattern, text):
    if pattern.endswith('*'):
        return text.startswith(pattern[:-1])
    return pattern == text

def allowed_until(pages, does, thing):
    best = None
    for paper in pages:
        end = paper.until if paper.until is not None else 10 ** 12
        if end > clock() and fits(paper.does, does) and fits(paper.thing, thing):
            rank = (len(paper.thing), len(paper.does), paper.says == 'never')
            if best is None or rank > best[0]:
                best = (rank, paper.says, end)
    return best[2] if best and best[1] == 'yes' else None

while is_open():
    ask = next_ask()
    # a porter may do it only if the person who sent them may do it too
    people = [ask.worker] + ([ask.sent_by] if ask.sent_by else [])
    walls = [papers(person) for person in people]
    ends = [allowed_until(pages, does, thing) for pages in walls for does, thing in ask.needs]
    if None in ends:
        refuse(ask)
    else:
        give(ask, ask.needs, min(ask.takes, min(ends) - clock()))

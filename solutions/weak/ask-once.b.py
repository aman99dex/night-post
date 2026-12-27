# Fetches the children of a whole list in one trip. Then it goes down into each of them.
def price(asks):
    return sum((part.first or 1) * (1 + price(part.asks)) for part in asks)

def fill(pairs, asks):
    for part in asks:
        ids = list({thing.id for thing, out in pairs})
        have = {}
        for i in range(0, len(ids), BAG):
            have.update(go(part.field, ids[i:i + BAG], part.first))
        for thing, out in pairs:
            found = have[thing.id]
            if found is None:
                out[part.field] = None
                continue
            below = [(t, {'name': t.name}) for t in (found if part.first is not None else [found])]
            if part.asks and below:
                fill(below, part.asks)
            out[part.field] = [o for t, o in below] if part.first is not None else below[0][1]

def solve(question):
    top = {'name': question.start.name}
    fill([(question.start, top)], question.asks)
    return top

while is_open():
    wait()
    question = take()
    if price(question.asks) > LIMIT:
        refuse(question)
    else:
        answer(question, solve(question))

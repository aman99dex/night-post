# Knows the price and remembers what it has fetched. But it still fetches one thing at a time.
def price(asks):
    return sum((part.first or 1) * (1 + price(part.asks)) for part in asks)

def look(thing, asks, known):
    result = {'name': thing.name}
    for part in asks:
        key = (part.field, thing.id, part.first)
        if key not in known:
            known[key] = go(part.field, [thing.id], part.first)[thing.id]
        found = known[key]
        if part.first is not None:
            result[part.field] = [look(t, part.asks, known) for t in found]
        elif found is None:
            result[part.field] = None
        else:
            result[part.field] = look(found, part.asks, known)
    return result

while is_open():
    wait()
    question = take()
    if price(question.asks) > LIMIT:
        refuse(question)
    else:
        answer(question, look(question.start, question.asks, {}))

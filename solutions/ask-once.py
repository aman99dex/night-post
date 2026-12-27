# First the price. Then one floor of the question after the other, never one thing after the other.
def price(asks):
    return sum((part.first or 1) * (1 + price(part.asks)) for part in asks)

def solve(question):
    top = {'name': question.start.name}
    floor = [(question.start.id, question.asks, top)]
    known = {}      # (field, first) -> {id: what is there}, only for this question
    while floor:
        wanted = {}
        for id, asks, out in floor:
            for part in asks:
                wanted.setdefault((part.field, part.first), []).append((id, part, out))
        floor = []
        for (field, first), jobs in wanted.items():
            have = known.setdefault((field, first), {})
            missing = list({id for id, part, out in jobs if id not in have})
            for i in range(0, len(missing), BAG):
                have.update(go(field, missing[i:i + BAG], first))
            for id, part, out in jobs:
                found = have[id]
                if found is None:
                    out[field] = None
                    continue
                results = []
                for thing in (found if first is not None else [found]):
                    result = {'name': thing.name}
                    results.append(result)
                    if part.asks:
                        floor.append((thing.id, part.asks, result))
                out[field] = results if first is not None else results[0]
    return top

while is_open():
    wait()
    question = take()
    if price(question.asks) > LIMIT:
        refuse(question)
    else:
        answer(question, solve(question))

# A loader collects wishes and goes on one trip for all of them. Each wish leaves a function to call when it is back.
class Loader:
    def __init__(self):
        self.queue = {}
        self.cache = {}

    def want(self, part, thing, then):
        self.queue.setdefault((part.field, part.first), []).append((thing.id, then))

    def dispatch(self):
        batch, self.queue = self.queue, {}
        for (field, first), wishes in batch.items():
            ids = sorted({id for id, _ in wishes if (field, first, id) not in self.cache})
            while ids:
                for id, found in go(field, ids[:BAG], first).items():
                    self.cache[field, first, id] = found
                ids = ids[BAG:]
            for id, then in wishes:
                then(self.cache[field, first, id])

def cost(asks):
    total = 0
    for part in asks:
        times = 1 if part.first is None else part.first
        total += times + times * cost(part.asks)
    return total

def look(loader, thing, asks):
    result = {'name': thing.name}
    for part in asks:
        def then(found, part=part):
            if found is None:
                result[part.field] = None
            elif part.first is None:
                result[part.field] = look(loader, found, part.asks)
            else:
                result[part.field] = [look(loader, t, part.asks) for t in found]
        loader.want(part, thing, then)
    return result

while is_open():
    wait()
    question = take()
    if cost(question.asks) > LIMIT:
        refuse(question)
        continue
    loader = Loader()
    result = look(loader, question.start, question.asks)
    while loader.queue:
        loader.dispatch()
    answer(question, result)

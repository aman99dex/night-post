# Two couriers for each group of parts, to be on the safe side.
# Small groups share a courier. Groups that need nothing from each other walk at the same time.
class Task:
    def __init__(self, parts):
        self.needs = {part.asks: part.needs for part in parts}   # twins become one
        self.facts = {}
        self.out = 0

    def root(self, asks):
        # the first part of the chain that is still unknown
        while self.needs[asks] and self.needs[asks] not in self.facts:
            asks = self.needs[asks]
        return asks

    def groups(self):
        chains = {}
        for asks in self.needs:
            if asks not in self.facts:
                chains.setdefault(self.root(asks), []).append(asks)
        loads = []
        for chain in sorted(chains.values(), key=len, reverse=True):
            for load in loads:
                if len(load) + len(chain) <= SATCHEL:
                    load.extend(chain)
                    break
            else:
                loads.append(chain)
        return loads

tasks = {}
while is_open():
    item = next_item()
    if item.what == 'question':
        question = item
        task = tasks[question.id] = Task(plan(question))
    else:
        question = item.question
        task = tasks[question.id]
        task.out -= 1
        for note in item.notes:
            if note.seen:
                task.facts[note.part] = note.fact
    if task.out == 0:
        loads = task.groups()
        if not loads:
            answer(question, task.facts)
        for load in loads:
            for twice in range(2):     # two see more than one
                send(question, load, task.facts)
                task.out += 1

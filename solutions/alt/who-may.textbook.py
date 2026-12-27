# Written the way a policy engine is usually explained: collect, deny, allow.
class Gate:
    def __init__(self, worker):
        now = clock()
        self.pages = [p for p in papers(worker) if p.until is None or p.until > now]

    def match(self, says, does, thing):
        return [p for p in self.pages if p.says == says and self.covers(p.does, does) and self.covers(p.thing, thing)]

    @staticmethod
    def covers(pattern, text):
        return text.startswith(pattern[:-1]) if pattern[-1] == '*' else pattern == text

    def ticks(self, does, thing):
        if self.match('never', does, thing):
            return 0
        yes = self.match('yes', does, thing)
        return max((float('inf') if p.until is None else p.until - clock() for p in yes), default=0)

while is_open():
    ask = next_ask()
    gates = [Gate(person) for person in (ask.worker, ask.sent_by) if person is not None]
    limit = min(gate.ticks(*need) for gate in gates for need in ask.needs)
    if limit <= 0:
        refuse(ask)
    else:
        give(ask, list(ask.needs), min(limit, ask.takes * 1.5))

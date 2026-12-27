from heapq import heappush, heappop

class Slate:
    def __init__(self):
        self.debt = {}     # name -> pennies owed, below 0 means the table owes them
        self.lines = {}    # bill number -> [(name, pennies), ...], adds up to 0

    # One small rule per kind of bill. Each gives back whole pennies.
    def split(self, bill):
        n = len(bill.people)
        if bill.kind == 'parts':
            whole = sum(bill.parts)
            each = [bill.coins * p // whole for p in bill.parts]
        else:
            own = bill.extras if bill.kind == 'extras' else (0,) * n
            rest = bill.coins - sum(own)
            each = [x + rest // n for x in own]
        left = bill.coins - sum(each)
        return [(name, x + (1 if i < left else 0))
                for i, (name, x) in enumerate(zip(bill.people, each))]

    def write(self, lines, sign):
        for name, pennies in lines:
            self.debt[name] = self.debt.get(name, 0) + sign * pennies

    def add(self, bill):
        lines = self.split(bill) + [(bill.payer, -bill.coins)]
        self.lines[bill.number] = lines
        self.write(lines, 1)

    def cancel(self, number):
        lines = self.lines.pop(number, None)
        if lines is None:
            return False
        self.write(lines, -1)
        return True

    def owes(self, name):
        return self.debt.get(name, 0)

    # Equal amounts meet first. After that, always the largest debt and the largest credit.
    def settle(self):
        get = {}            # pennies -> names who are owed exactly this
        for name, x in self.debt.items():
            if x < 0:
                get.setdefault(-x, []).append(name)
        out = []
        owe = []
        for name, x in self.debt.items():
            if x > 0 and get.get(x):
                out.append((name, get[x].pop(), x))
            elif x > 0:
                heappush(owe, (-x, name))
        due = []
        for x, names in get.items():
            for name in names:
                heappush(due, (-x, name))
        while owe:
            x, a = heappop(owe)
            y, b = heappop(due)
            c = min(-x, -y)
            out.append((a, b, c))
            if -x > c:
                heappush(owe, (x + c, a))
            if -y > c:
                heappush(due, (y + c, b))
        self.debt = {}
        return out

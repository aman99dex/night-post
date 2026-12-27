# Remembers who owes whom, and settles pair by pair.
class Slate:
    def __init__(self):
        self.pairs = {}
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
        self.pair(lines, 1)

    def pair(self, lines, sign):
        payer = lines[-1][0]
        for name, x in lines[:-1]:
            if name != payer:
                k, s = ((name, payer), sign) if name < payer else ((payer, name), -sign)
                self.pairs[k] = self.pairs.get(k, 0) + s * x

    def cancel(self, number):
        lines = self.lines.pop(number, None)
        if lines is None:
            return False
        self.write(lines, -1)
        self.pair(lines, -1)
        return True

    def owes(self, name):
        return self.debt.get(name, 0)

    def settle(self):
        out = [(a, b, x) if x > 0 else (b, a, -x) for (a, b), x in self.pairs.items() if x]
        self.pairs = {}
        self.debt = {}
        return out

# Everything right except the pennies: each part is rounded on its own.
class Slate:
    def __init__(self):
        self.debt = {}
        self.lines = {}
    def add(self, bill):
        n = len(bill.people)
        if bill.kind == 'parts':
            whole = sum(bill.parts)
            each = [round(bill.coins * p / whole) for p in bill.parts]
        elif bill.kind == 'extras':
            rest = bill.coins - sum(bill.extras)
            each = [x + round(rest / n) for x in bill.extras]
        else:
            each = [round(bill.coins / n)] * n
        lines = list(zip(bill.people, each)) + [(bill.payer, -bill.coins)]
        self.lines[bill.number] = lines
        for name, x in lines:
            self.debt[name] = self.debt.get(name, 0) + x
    def cancel(self, number):
        if number not in self.lines:
            return False
        for name, x in self.lines.pop(number):
            self.debt[name] = self.debt.get(name, 0) - x
        return True
    def owes(self, name):
        return self.debt.get(name, 0)
    def settle(self):
        owe = [[n, x] for n, x in self.debt.items() if x > 0]
        get = [[n, -x] for n, x in self.debt.items() if x < 0]
        out = []
        while owe and get:
            c = min(owe[-1][1], get[-1][1])
            out.append((owe[-1][0], get[-1][0], c))
            owe[-1][1] -= c
            get[-1][1] -= c
            if not owe[-1][1]:
                owe.pop()
            if not get[-1][1]:
                get.pop()
        self.debt = {}
        return out

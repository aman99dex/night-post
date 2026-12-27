# Correct, but reads every line on the slate for each question.
class Slate:
    def __init__(self):
        self.settled = []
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
        total = 0
        for lines in self.lines.values():
            for who, x in lines:
                if who == name:
                    total += x
        for a, b, c in self.settled:
            if a == name:
                total -= c
            if b == name:
                total += c
        return total

    def settle(self):
        owe = []
        get = []
        for name, x in self.debt.items():
            if x > 0:
                owe.append((name, x))
            elif x < 0:
                get.append((name, -x))
        out = []
        while owe:
            a, x = owe.pop()
            b, y = get.pop()
            c = min(x, y)
            out.append((a, b, c))
            if x > c:
                owe.append((a, x - c))
            if y > c:
                get.append((b, y - c))
        self.debt = {}
        self.settled += out
        return out

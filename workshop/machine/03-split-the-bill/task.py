class Ledger:
    def __init__(self):
        self.balances = {}
        self.bills = 0

    def add(self, payer, amount, among):
        share = amount / len(among)
        for name in among:
            self.balances[name] = self.balances.get(name, 0) - share
        self.balances[payer] = self.balances.get(payer, 0) + amount
        self.bills += 1
        return self.bills

    def balance(self, name):
        return round(self.balances.get(name, 0))

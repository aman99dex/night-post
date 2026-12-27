# Clean rules, but every cart pays by the rule of today.
class Flat:
    def __init__(self, coins):
        self.coins = coins
    def fee(self, cart, hours):
        return self.coins

class Hourly:
    def __init__(self, coins):
        self.coins = coins
    def fee(self, cart, hours):
        return self.coins * hours

class AtMost:
    def __init__(self, rule, coins):
        self.rule = rule
        self.coins = coins
    def fee(self, cart, hours):
        return min(self.coins, self.rule.fee(cart, hours))

class Cheaper:
    def __init__(self, rule, other):
        self.rule = rule
        self.other = other
    def fee(self, cart, hours):
        return min(self.rule.fee(cart, hours), self.other.fee(cart, hours))

class Yard:
    def __init__(self, bays):
        self.free = {bay.number: bay for bay in bays}
        self.tickets = {}       # cart number -> (bay, the rule it came in under)
        self.signs = []
        self.rule = None

    def charge_by(self, rule):
        self.rule = rule

    def add_rule(self, sign):
        self.signs.append(sign)

    def drop_rule(self, sign):
        self.signs.remove(sign)

    def fits(self, cart, bay):
        return bay.size >= cart.size and all(sign.allows(cart, bay) for sign in self.signs)

    def arrive(self, cart):
        for bay in self.free.values():
            if self.fits(cart, bay):
                del self.free[bay.number]
                self.tickets[cart.number] = (bay, self.rule)
                return bay.number
        return None

    def leave(self, cart, hours):
        bay, rule = self.tickets.pop(cart.number)
        self.free[bay.number] = bay
        return self.rule.fee(cart, hours)

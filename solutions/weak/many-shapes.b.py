# One price function knows all the kinds, and asks strangers for theirs.
class Flat:
    def __init__(self, coins):
        self.coins = coins

class Hourly:
    def __init__(self, coins):
        self.coins = coins

class AtMost:
    def __init__(self, rule, coins):
        self.rule = rule
        self.coins = coins

class Cheaper:
    def __init__(self, rule, other):
        self.rule = rule
        self.other = other

def price(rule, cart, hours):
    if isinstance(rule, Flat):
        return rule.coins
    if isinstance(rule, Hourly):
        return rule.coins * hours
    if isinstance(rule, AtMost):
        return min(rule.coins, price(rule.rule, cart, hours))
    if isinstance(rule, Cheaper):
        return min(price(rule.rule, cart, hours), price(rule.other, cart, hours))
    return rule.fee(cart, hours)        # a stranger's rule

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
        return price(rule, cart, hours)

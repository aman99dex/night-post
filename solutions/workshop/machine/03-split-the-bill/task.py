from itertools import count


def by_weight(amount, weights):
    """Shares in proportion to whole-number weights, to the penny. Largest remainder first."""
    total = sum(weights.values())
    if total <= 0:
        raise ValueError('somebody has to pay')
    shares = {name: amount * weight // total for name, weight in weights.items()}
    # sorted() keeps the order of equal ones, so the earlier name comes first
    for name in sorted(weights, key=lambda name: -(amount * weights[name] % total))[:amount - sum(shares.values())]:
        shares[name] += 1
    return shares


def equal(amount, among):
    names = list(among)
    if len(set(names)) != len(names):
        raise ValueError('a name is in the list twice')
    return by_weight(amount, dict.fromkeys(names, 1))


def exact(amount, among):
    if sum(among.values()) != amount:
        raise ValueError(f'the shares add up to {sum(among.values())}, not to {amount}')
    return dict(among)


def percent(amount, among):
    if sum(among.values()) != 100:
        raise ValueError(f'this is {sum(among.values())} percent, not 100')
    return by_weight(amount, among)


SPLITS = {'equal': equal, 'exact': exact, 'percent': percent, 'shares': by_weight}
EXACT_UP_TO = 12


class Ledger:
    def __init__(self):
        self._entries = {}  # number -> (payer, amount, shares)
        self._numbers = count(1)
        self._balances = {}

    def add(self, payer, amount, among, how='equal'):
        if type(amount) is not int or amount <= 0:
            raise ValueError(f'the amount must be a whole number of pennies above 0, not {amount!r}')
        if how not in SPLITS:
            raise ValueError(f'unknown way to split {how!r}, use one of {", ".join(SPLITS)}')
        if not among:
            raise ValueError('nobody shares this bill')
        if how != 'equal' and any(type(n) is not int or n < 0 for n in among.values()):
            raise ValueError('every number must be a whole number, 0 or more')
        entry = payer, amount, SPLITS[how](amount, among)
        number = next(self._numbers)
        self._entries[number] = entry
        self._book(entry, 1)
        return number

    def pay(self, giver, receiver, amount):
        """Money that Ada hands to Bo is a bill that Ada paid for Bo."""
        return self.add(giver, amount, [receiver])

    def remove(self, number):
        if number not in self._entries:
            raise ValueError(f'there is no bill or payment number {number}')
        self._book(self._entries.pop(number), -1)

    def _book(self, entry, sign):
        payer, amount, shares = entry
        self._change(payer, sign * amount)
        for name, share in shares.items():
            self._change(name, -sign * share)

    def _change(self, name, pennies):
        self._balances[name] = self._balances.get(name, 0) + pennies

    def balance(self, name):
        return self._balances.get(name, 0)

    def settle(self):
        open_ones = [(name, pennies) for name, pennies in self._balances.items() if pennies]
        groups = even_groups(open_ones) if len(open_ones) <= EXACT_UP_TO else [open_ones]
        return [payment for group in groups for payment in chain(group)]


def chain(people):
    """Payments that make one group even: at most one fewer than there are people."""
    givers = [[name, -pennies] for name, pennies in people if pennies < 0]
    takers = [[name, pennies] for name, pennies in people if pennies > 0]
    payments = []
    while givers and takers:
        giver, taker = givers[-1], takers[-1]
        pennies = min(giver[1], taker[1])
        payments.append((giver[0], taker[0], pennies))
        giver[1] -= pennies
        taker[1] -= pennies
        if not giver[1]:
            givers.pop()
        if not taker[1]:
            takers.pop()
    return payments


def even_groups(people):
    """Cut the people into as many groups with the sum 0 as possible. 2^n sets, so only for few people."""
    n = len(people)
    total, best, last = [0] * (1 << n), [0] * (1 << n), [0] * (1 << n)
    for mask in range(1, 1 << n):
        low = (mask & -mask).bit_length() - 1
        total[mask] = total[mask & (mask - 1)] + people[low][1]
        last[mask] = max((i for i in range(n) if mask >> i & 1), key=lambda i: best[mask ^ 1 << i])
        best[mask] = best[mask ^ 1 << last[mask]] + (total[mask] == 0)
    groups, mask = [], (1 << n) - 1
    while mask:
        if total[mask] == 0:
            groups.append([])
        groups[-1].append(people[last[mask]])
        mask ^= 1 << last[mask]
    return groups

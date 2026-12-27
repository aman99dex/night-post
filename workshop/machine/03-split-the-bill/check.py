import random

from stages import fail, run, stage, want, watch


def sums(ledger, wanted, why=''):
    """These balances, and all others are 0."""
    for name, pennies in wanted.items():
        want(ledger.balance(name), pennies, why)


@stage('even shares, to the penny')
def one():
    ledger = watch('ledger', 'Ledger')
    want(ledger.add('Ada', 900, ['Ada', 'Bo', 'Cleo']), 1)
    sums(ledger, {'Ada': 600, 'Bo': -300, 'Cleo': -300})
    ledger = watch('ledger', 'Ledger')
    ledger.add('Ada', 1000, ['Ada', 'Bo', 'Cleo'])
    sums(ledger, {'Ada': 666, 'Bo': -333, 'Cleo': -333}, 'The shares are 334, 333 and 333. Ada paid 1000 and her own share is 334.')
    want(ledger.add('Dov', 1000, ['Cleo', 'Bo', 'Ada']), 2)
    sums(ledger, {'Ada': 333, 'Bo': -666, 'Cleo': -667, 'Dov': 1000}, 'This time Cleo is the first in the list, so she pays 334.')
    want(ledger.balance('Eve'), 0, 'Nobody has seen Eve.')
    ledger = watch('ledger', 'Ledger')
    ledger.add('Ada', 5, ['Bo', 'Cleo', 'Dov', 'Eve', 'Fay', 'Gus', 'Hal'])
    sums(ledger, {'Ada': 5, 'Bo': -1, 'Fay': -1, 'Gus': 0, 'Hal': 0}, '5 pennies among 7 people: the first five pay one each.')
    rnd, names = random.Random(1), ['Ada', 'Bo', 'Cleo', 'Dov', 'Eve']
    ledger = watch('ledger', 'Ledger')
    for _ in range(300):
        ledger.add(rnd.choice(names), rnd.randint(1, 9999), rnd.sample(names, rnd.randint(1, 5)))
        total = sum(ledger.raw.balance(name) for name in names)
        if total != 0 or type(total) is not int:
            fail(f'After some bills all balances together are {total}. They must be the whole number 0 at every moment.')
    ledger = watch('ledger', 'Ledger')
    huge = 10 ** 17 + 1
    ledger.add('Ada', huge, ['Bo'])
    want(ledger.balance('Bo'), -huge, 'A float cannot hold a number like this exactly.')


@stage('four ways to split')
def two():
    def shares(amount, among, how, wanted, why=''):
        ledger = watch('ledger', 'Ledger')
        ledger.add('Zoe', amount, among, how)
        sums(ledger, {name: -pennies for name, pennies in wanted.items()}, why)
        want(ledger.balance('Zoe'), amount)

    shares(1000, ['Ada', 'Bo', 'Cleo'], 'equal', {'Ada': 334, 'Bo': 333, 'Cleo': 333})
    shares(1000, {'Ada': 700, 'Bo': 300, 'Cleo': 0}, 'exact', {'Ada': 700, 'Bo': 300, 'Cleo': 0})
    shares(1000, {'Ada': 50, 'Bo': 30, 'Cleo': 20}, 'percent', {'Ada': 500, 'Bo': 300, 'Cleo': 200})
    shares(10, {'Ada': 25, 'Bo': 25, 'Cleo': 50}, 'percent', {'Ada': 3, 'Bo': 2, 'Cleo': 5}, 'Ada and Bo both lost half a penny. One penny is left, and Ada comes first.')
    shares(100, {'Ada': 1, 'Bo': 2}, 'shares', {'Ada': 33, 'Bo': 67}, 'Ada lost a third of a penny and Bo two thirds, so Bo pays the penny that is left.')
    shares(100, {'Ada': 3, 'Bo': 3, 'Cleo': 1}, 'shares', {'Ada': 43, 'Bo': 43, 'Cleo': 14}, 'The shares cut down are 42, 42 and 14. Two pennies are left.')
    shares(7, {'Ada': 0, 'Bo': 5}, 'shares', {'Ada': 0, 'Bo': 7})
    # Exact shares: 14285714285714285.857, 28571428571428571.714 and 57142857142857143.428
    shares(10 ** 17 + 1, {'Ada': 1, 'Bo': 2, 'Cleo': 4}, 'shares', {'Ada': 14285714285714286, 'Bo': 28571428571428572, 'Cleo': 57142857142857143}, 'With such numbers a float is no longer exact.')

    ledger = watch('ledger', 'Ledger')
    ledger.add('Ada', 100, ['Ada', 'Bo'])
    for args, why in [
        ((0, ['Bo']), 'The amount is 0.'), ((-5, ['Bo']), 'The amount is negative.'), ((9.5, ['Bo']), 'Half pennies do not exist.'),
        ((10, []), 'Nobody shares the bill.'), ((10, {}, 'shares'), 'Nobody shares the bill.'), ((10, ['Bo', 'Bo']), 'Bo is in the list twice.'),
        ((10, {'Ada': 4, 'Bo': 5}, 'exact'), '4 and 5 are 9, not 10.'), ((10, {'Ada': 60, 'Bo': 30}, 'percent'), 'This is only 90 percent.'),
        ((10, {'Ada': 12, 'Bo': -2}, 'exact'), 'A share is negative.'), ((10, {'Ada': 110, 'Bo': -10}, 'percent'), 'A share is negative.'),
        ((10, {'Ada': 0, 'Bo': 0}, 'shares'), 'Somebody has to pay.'), ((10, {'Ada': 3, 'Bo': -1}, 'shares'), 'A share is negative.'),
        ((10, {'Ada': 1}, 'by mood'), 'Nobody knows this way to split.'),
    ]:
        ledger.add.refuses(ValueError, 'Bo', *args, why=why)
        want(ledger.balance('Bo'), -50, 'A refused bill changes nothing.')
    want(ledger.add('Ada', 10, ['Ada']), 2, 'A refused bill gets no number.')


def even(ledger, names, most, why):
    """Do these payments bring everybody to 0?"""
    left = {name: ledger.raw.balance(name) for name in names}
    before = dict(left)
    payments = ledger.settle()
    try:
        payments = [(giver, receiver, pennies) for giver, receiver, pennies in payments]
    except (TypeError, ValueError):
        fail(f'ledger.settle() gave {payments!r}. It should be a list of (from, to, pennies).')
    told = f'The balances are {before}.\nledger.settle() gave {payments}.'
    for giver, receiver, pennies in payments:
        if type(pennies) is not int or pennies <= 0:
            fail(told, f'{pennies!r} is not a whole number above 0.')
        for name, change in [(giver, pennies), (receiver, -pennies)]:
            if name not in left:
                fail(told, f'Nobody here is called {name!r}.')
            left[name] += change
    if any(left.values()):
        fail(told, f'After these payments the balances are {left}. All should be 0.')
    if len(payments) > most:
        fail(told, f'These are {len(payments)} payments. {why}')
    if {name: ledger.raw.balance(name) for name in names} != before:
        fail(told, 'settle() changed the balances. It should only propose.')
    return payments


def with_balances(numbers):
    """A ledger in which person i has the balance numbers[i]."""
    ledger = watch('ledger', 'Ledger')
    for i, pennies in enumerate(numbers):
        if pennies > 0:
            ledger.raw.add(f'p{i}', pennies, ['Kit'])
        elif pennies < 0:
            ledger.raw.add('Kit', -pennies, [f'p{i}'])
    return ledger, [f'p{i}' for i in range(len(numbers))] + ['Kit']


@stage('settle, pay and take back')
def three():
    ledger = watch('ledger', 'Ledger')
    want(ledger.settle(), [], 'Nobody owes anything.')
    ledger.add('Ada', 900, ['Ada', 'Bo', 'Cleo'])
    ledger.add('Bo', 300, ['Cleo'])
    even(ledger, ['Ada', 'Bo', 'Cleo'], 1, 'Bo is even already, so Cleo can pay Ada everything at once.')
    want(ledger.pay('Cleo', 'Ada', 250), 3, 'A payment gets the next number.')
    sums(ledger, {'Ada': 350, 'Bo': 0, 'Cleo': -350}, 'Cleo gave Ada 250.')
    ledger.pay.refuses(ValueError, 'Cleo', 'Ada', 0)
    ledger.remove(2)
    sums(ledger, {'Ada': 350, 'Bo': -300, 'Cleo': -50}, 'Bill 2 was never there: Bo had paid 300 for Cleo.')
    ledger.remove(3)
    sums(ledger, {'Ada': 600, 'Bo': -300, 'Cleo': -300}, 'Payment 3 was never there.')
    ledger.remove.refuses(ValueError, 3, why='It is gone already.')
    ledger.remove.refuses(ValueError, 99, why='It never existed.')
    want(ledger.add('Ada', 1000, {'Bo': 1, 'Cleo': 2}, 'shares'), 4, 'Numbers are never used again.')
    ledger.remove(4)
    ledger.remove(1)
    sums(ledger, {'Ada': 0, 'Bo': 0, 'Cleo': 0}, 'Every bill was taken back.')
    want(ledger.settle(), [])

    rnd = random.Random(5)
    for size in (2, 5, 13, 40, 200):
        numbers = [rnd.randint(-900, 900) or 1 for _ in range(size - 1)]
        ledger, names = with_balances(numbers + [-sum(numbers)])
        n = sum(ledger.raw.balance(name) != 0 for name in names)
        even(ledger, names, n - 1, f'With {n} people whose balance is not 0, at most {n - 1} are needed.')


@stage('the fewest payments')
def four():
    for numbers, fewest, why in [
        ([5, -5, 8, -8], 2, 'Two pairs are even among themselves, so 2 are enough.'),
        ([9, 6, -7, -8], 3, ''),
        ([-290, 100, -90, 200, -110, 190], 4, 'Three of them are even among themselves, and so are the other three.'),
        ([-60, -80, 110, -110, 120, -120, 130, -90, 100], 6, ''),
        ([-110, 10, 200, -150, -230, 160, -90, 290, 140, -290, 150, -80], 8, ''),
        ([-190, -190, 220, 80, -100, 70, -290, -220, 120, -230, -180, 910], 9, ''),
    ]:
        ledger, names = with_balances(numbers)
        even(ledger, names, fewest, why or f'It is possible with {fewest}.')
    rnd = random.Random(8)
    for size in (13, 30):
        numbers = [rnd.randint(-900, 900) or 1 for _ in range(size - 1)]
        ledger, names = with_balances(numbers + [-sum(numbers)])
        even(ledger, names, size - 1, f'With {size} people, {size - 1} are good enough.')


run()

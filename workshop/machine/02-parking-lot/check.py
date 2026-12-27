import random

from stages import Clock, fail, need, run, stage, together, want, watch, within


@stage('every cart finds the right place')
def one():
    yard = watch('yard', 'Yard', [{'small': 1, 'large': 1}, {'small': 1, 'medium': 2, 'large': 1}])
    want(yard.free(), {'small': 2, 'medium': 2, 'large': 2})
    want(yard.park('B1', 'barrow'), (0, 'small', 1))
    want(yard.park('B2', 'barrow'), (1, 'small', 1), 'The smallest size that fits comes first, even on a higher floor.')
    want(yard.park('C1', 'cart'), (1, 'medium', 1), 'The smallest size that fits comes first, even on a higher floor.')
    want(yard.park('B3', 'barrow'), (1, 'medium', 2), 'No small place is free, so a barrow takes a medium one.')
    want(yard.park('C2', 'cart'), (0, 'large', 1))
    want(yard.free(), {'small': 0, 'medium': 0, 'large': 1})
    want(yard.park('W1', 'wagon'), (1, 'large', 1))
    want(yard.park('W2', 'wagon'), None, 'Nothing is free.')
    want(yard.find('C2'), (0, 'large', 1))
    want(yard.find('W2'), None, 'It did not get in.')
    yard.leave('B1')
    want(yard.find('B1'), None)
    want(yard.park('C3', 'cart'), None, 'Only a small place is free, and a cart does not fit there.')
    yard.leave('B3')
    want(yard.free(), {'small': 1, 'medium': 1, 'large': 0})
    yard.park.refuses(ValueError, 'C1', 'cart', why='C1 is already in the yard.')
    yard.leave.refuses(ValueError, 'B1', why='B1 left a while ago.')
    yard.park.refuses(ValueError, 'X1', 'ship', why='Nobody knows how big a ship is.')
    want(yard.free(), {'small': 1, 'medium': 1, 'large': 0}, 'A refused call changes nothing.')
    want(yard.park('C3', 'cart'), (1, 'medium', 2))


@stage('the price')
def two():
    clock = Clock(500)
    for kind, minutes, pennies, why in [
        ('cart', 0, 0, ''), ('cart', 15, 0, '15 minutes are free.'), ('cart', 16, 20, 'After 15 minutes the first hour counts.'),
        ('cart', 60, 20, '60 minutes are 1 hour.'), ('cart', 61, 40, '61 minutes are 2 hours that have begun.'),
        ('barrow', 130, 30, ''), ('wagon', 130, 120, ''), ('wagon', 480, 320, ''), ('wagon', 700, 320, 'Nobody pays for more than 8 hours in 24 hours.'),
        ('barrow', 1440, 80, 'Exactly 24 hours.'), ('barrow', 1441, 90, '24 hours cost 80, and one more hour has begun.'),
        ('cart', 1440 * 3 + 500, 640, 'Three full days and one more day at the limit.'),
    ]:
        yard = watch('yard', 'Yard', [{'medium': 1, 'large': 1}], clock=clock)
        clock.to(500)
        yard.park('A1', kind)
        clock.to(500 + minutes)
        want(yard.leave('A1'), pennies, why)
    yard = watch('yard', 'Yard', [{'medium': 2}], clock=clock)
    clock.to(0)
    yard.park('A1', 'cart')
    clock.to(50)
    yard.park('A2', 'barrow')
    clock.to(100)
    want(yard.leave('A1'), 40)
    want(yard.leave('A2'), 10, 'It is a barrow, also when it stands in a medium place.')
    yard.park('A1', 'cart')
    clock.to(110)
    want(yard.leave('A1'), 0, 'It came a second time, 10 minutes ago.')


@stage('60,000 places and other prices')
def three():
    clock = Clock()
    asked = []

    def price(kind, minutes):
        asked.append((kind, minutes))
        if minutes > 100:
            raise RuntimeError('the till is stuck')
        return minutes * 7

    yard = watch('yard', 'Yard', [{'medium': 1}], clock=clock, price=price)
    yard.park('A1', 'barrow')
    clock.to(9)
    want(yard.leave('A1'), 63, 'price(kind, minutes) says 7 pennies for each minute, also for the first 15.')
    if asked != [('barrow', 9)]:
        fail(f"A barrow stayed for 9 minutes. price should be asked once, as price('barrow', 9), but these were the arguments: {asked}")
    yard.park('A2', 'cart')
    clock.to(500)
    yard.leave.refuses(RuntimeError, 'A2', why='The price function raised it.')
    want(yard.find('A2'), (0, 'medium', 1), 'Nobody has paid, so the cart is still there.')
    want(yard.free(), {'small': 0, 'medium': 0, 'large': 0})
    clock.to(510)

    big = need('Yard')([{'small': 1000, 'medium': 1000, 'large': 1000}] * 20, clock=clock, price=lambda kind, minutes: 1)
    why = 'If park looks at each place one by one, a full yard means 60,000 looks for one cart.'
    given = {}
    for i in within(2.5, range(59_990), 'carts', why):
        given[i] = big.park(i, ('barrow', 'cart', 'wagon')[i // 20_000])
    if len(set(given.values())) != len(given) or None in given.values():
        fail('In the big yard two carts got the same place, or a cart got none while places were free.')
    rnd = random.Random(3)
    here = list(given)
    for step in within(2.5, range(6_000), 'carts that left and came back', why):
        at = rnd.randrange(len(here))
        old = here[at]
        big.leave(old)
        here[at] = 100_000 + step
        size = given[old][1]
        given[here[at]] = place = big.park(here[at], {'small': 'barrow', 'medium': 'cart', 'large': 'wagon'}[size])
        if place is None:
            fail(f'In the big yard {given[old]} became free, but the next cart that fits there got None.')
        want(big.find(here[at]), place)
    free = big.free()
    if sum(free.values()) != 10:
        fail(f'59,990 of 60,000 places are taken, but free() gives {free}.')
    for plate in here:
        if given[plate][1] == 'large':
            big.leave(plate)
    got = [big.park(f'W{i}', 'wagon') for i in range(3)]
    if got != [(0, 'large', 1), (0, 'large', 2), (0, 'large', 3)]:
        fail(f'All wagons left the big yard, in mixed order. The next three wagons should get large places 1, 2 and 3 on floor 0, but they got {got}.')


def trying(call, *args):
    try:
        return call(*args)
    except ValueError:
        return ValueError


@stage('eight gates at once')
def four():
    for _ in range(8):
        clock = Clock()
        yard = need('Yard')([{'medium': 1}], clock=clock)
        yard.park('A', 'cart')
        clock.now = 30
        paid = together(*[lambda: trying(yard.leave, 'A')] * 6)
        if paid.count(20) != 1 or paid.count(ValueError) != 5:
            fail(f'6 gates let the same cart leave at the same moment. One should get the price 20 and five a ValueError. They got: {[getattr(p, "__name__", p) for p in paid]}')
        if yard.free()['medium'] != 1:
            fail(f'6 gates let the same cart leave at the same moment. One place should be free now, but free() gives {yard.free()}.')
    for _ in range(2):
        clock = Clock()
        yard = need('Yard')([{'medium': 3}, {'medium': 1}], clock=clock)
        got = together(*[lambda p=p: yard.park(p, 'cart') for p in 'ABCDEFGH'])
        places = [p for p in got if p]
        if len(places) != 4 or len(set(places)) != 4:
            fail(f'8 carts came at the same moment and 4 places were free. These places were given: {places}')
        if yard.free()['medium'] != 0:
            fail(f'All 4 places are taken by 8 gates at once, but free() gives {yard.free()}.')
        yard.leave('ABCDEFGH'[got.index(places[0])])
        got = together(*[lambda: trying(yard.park, 'Z', 'cart')] * 4, lambda: yard.park('Y', 'cart'))
        if len([p for p in got if isinstance(p, tuple)]) != 1:
            fail(f'One place was free. Four gates tried to park the plate Z, one gate the plate Y. They got: {[getattr(p, "__name__", p) for p in got]}')
        if yard.free()['medium'] != 0:
            fail(f'The yard is full again, but free() gives {yard.free()}.')
    yard = need('Yard')([{'medium': 8}], clock=Clock())
    got = together(*[lambda: trying(yard.park, 'Z', 'cart')] * 8)
    if len([p for p in got if isinstance(p, tuple)]) != 1 or yard.free()['medium'] != 7:
        fail(f'8 gates parked the same plate at the same moment. Exactly one may succeed. They got: {[getattr(p, "__name__", p) for p in got]}')

    def gate(g):
        for i in range(5):
            if yard.park(f'{g}-{i}', 'cart'):
                yard.leave(f'{g}-{i}')
    together(*[lambda g=g: gate(g) for g in range(8)])
    if yard.free()['medium'] != 7:
        fail(f'Many carts came and left through 8 gates. 7 places should be free, but free() gives {yard.free()}.')
    places = [yard.park(i, 'cart') for i in range(7)]
    if len(set(places)) != 7 or None in places:
        fail(f'Many carts came and left through 8 gates. After that, 7 more carts got these places: {places}')


run()

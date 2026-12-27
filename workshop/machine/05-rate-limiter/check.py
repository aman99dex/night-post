import random
import tracemalloc

from stages import Clock, fail, need, run, stage, together, want, watch, within


@stage('any stretch of time')
def one():
    clock = Clock()
    limiter = watch('limiter', 'Limiter', 3, 10, clock)
    for _ in range(3):
        want(limiter.allow('Ada'), True)
    want(limiter.allow('Ada'), False, 'This is the fourth letter in 10 seconds.')
    want(limiter.allow('Bo'), True, 'Bo is counted alone.')
    limiter = watch('limiter', 'Limiter', 3, 10, clock)
    clock.to(108)
    for _ in range(3):
        want(limiter.allow('Ada'), True)
    clock.to(111)
    want(limiter.allow('Ada'), False, 'Three letters came at 108. That is 3 seconds ago, so they still count.')
    clock.to(117)
    want(limiter.allow('Ada'), False)
    clock.to(118)
    want(limiter.allow('Ada'), True, 'The letters from 108 are exactly 10 seconds old and do not count any more.')
    limiter = watch('limiter', 'Limiter', 2, 10, clock)
    for now, right in [(200, True), (204, True), (209, False), (210, True), (213, False), (214, True), (219, False), (220, True)]:
        clock.to(now)
        want(limiter.allow('Ada'), right, 'Refused letters do not count, and each old letter makes room for one new letter.')
    rnd = random.Random(2)
    limiter, times, clock.now = need('Limiter')(4, 7, clock), [], 0
    for _ in range(3000):
        clock.now += rnd.choice([0, 0.5, 1, 3])
        got = limiter.allow('Ada')
        right = sum(t > clock.now - 7 for t in times) < 4
        if got is not right:
            fail(f'The limit is 4 in 7 seconds. Letters were allowed at {times[-5:]}. Now it is {clock.now}, and allow gave {got!r}. {right} is right.')
        if got:
            times.append(clock.now)


def soon(limiter, who, right, why=''):
    got = limiter.retry_after(who)
    want(right if got == right else got, right, why)   # 0.0 is as good as 0


@stage('come back later, and own rules')
def two():
    clock = Clock(100)
    limiter = watch('limiter', 'Limiter', 2, 10, clock)
    soon(limiter, 'Ada', 0)
    limiter.allow('Ada')
    clock.to(103)
    soon(limiter, 'Ada', 0, 'She may send one more now.')
    limiter.allow('Ada')
    soon(limiter, 'Ada', 7, 'The letter from 100 stops counting at 110.')
    clock.to(109)
    soon(limiter, 'Ada', 1)
    soon(limiter, 'Ada', 1, 'Asking changes nothing.')
    clock.to(110)
    soon(limiter, 'Ada', 0)
    want(limiter.allow('Ada'), True)
    soon(limiter, 'Ada', 3, 'The letters from 103 and 110 count. The first one stops at 113.')

    limiter = watch('limiter', 'Limiter', 1, 10, clock)
    clock.to(200)
    limiter.set_rules('Shop', [(2, 1), (5, 60)])
    want(limiter.allow('Shop'), True)
    want(limiter.allow('Shop'), True, 'Own rules replace the general rule.')
    want(limiter.allow('Shop'), False, 'At most 2 in one second.')
    soon(limiter, 'Shop', 1)
    clock.to(201)
    limiter.allow('Shop')
    limiter.allow('Shop')
    for _ in range(4):
        limiter.allow('Shop')
    clock.to(202)
    want(limiter.allow('Shop'), True, 'Only 4 letters were allowed so far. The refused ones must not count for the rule of 5 in 60 seconds.')
    want(limiter.allow('Shop'), False, 'At most 5 in 60 seconds.')
    soon(limiter, 'Shop', 58, 'The letters from 200 stop counting at 260.')
    want(limiter.allow('Bo'), True)
    want(limiter.allow('Bo'), False, 'The general rule is still 1 in 10 seconds for all others.')
    for rules in ([], [(0, 5)], [(3, 0)], [(3, 5), (2, -1)]):
        limiter.set_rules.refuses(ValueError, 'Cleo', rules)


@stage('small memory, quick answers')
def three():
    clock = Clock()
    limiter = need('Limiter')(5, 10, clock)
    limiter.set_rules('Shop', [(1, 10)])
    limiter.allow('Shop')
    tracemalloc.start()
    try:
        before = tracemalloc.get_traced_memory()[0]
        for i in within(5, range(30_000), 'letters from different customers'):
            if i % 50 == 0:
                clock.now += 1
            if limiter.allow(f'customer {i}') is not True:
                fail(f'Customer {i} sent the first letter ever, and it was refused.')
        used = tracemalloc.get_traced_memory()[0] - before
    finally:
        tracemalloc.stop()
    if used > 3_000_000:
        fail(f'30,000 customers sent one letter each. Only the last 500 still matter, but the limiter holds {used / 1e6:.0f} MB more than before. It should stay under 3 MB.')
    if limiter.allow('Shop') is not True or limiter.allow('Shop') is not False:
        fail('The Shop has its own rule, 1 letter in 10 seconds. After 30,000 other customers this rule is gone. Forget old letters, but keep the rules.')

    limiter, clock.now = need('Limiter')(40_000, 1000, clock), 0
    for i in within(2.5, range(50_000), 'letters from one big customer', 'If each call looks at all letters of the customer, 40,000 letters mean 40,000 looks for one more.'):
        clock.now += 0.001
        if limiter.allow('Shop') is not (i < 40_000):
            fail(f'The limit is 40,000 in 1,000 seconds. Letter {i + 1:,} of the same customer got the wrong answer.')
    limiter = need('Limiter')(5, 1000, clock)
    for i in within(2.5, range(50_000), 'letters from 20,000 customers', 'If each call looks at all customers, 20,000 customers mean 20,000 looks for one letter.'):
        clock.now += 0.001
        limiter.allow(i % 20_000)


@stage('eight counters at once')
def four():
    clock = Clock()
    limiter = need('Limiter')(5, 10, clock)

    def counter(names):
        return [who for who in names for _ in range(2) if limiter.allow(who)]
    for turn in range(4):
        clock.now += 11
        names = [f'{who} {turn}' for who in ('Ada', 'Bo')] + ['Cleo']
        allowed = [who for part in together(*[lambda: counter(names)] * 8) for who in part]
        for who in names:
            if allowed.count(who) != 5:
                fail(f'8 threads brought 16 letters from {who} at the same moment. The limit is 5, but {allowed.count(who)} were allowed.')
    if limiter.allow('Cleo') is not False:
        fail('5 letters from Cleo were allowed by 8 threads a moment ago. The next one should be refused, but it was allowed. Some letters were not counted.')


run()

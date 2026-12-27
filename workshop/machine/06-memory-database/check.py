import random
import threading

from stages import Clock, fail, need, run, stage, together, want, watch, within

BIG = 40_000


@stage('write, read, wipe, count')
def one():
    store = watch('store', 'Store', Clock())
    want(store.get('road 1'), None)
    want(store.count('open'), 0)
    store.set('road 1', 'open')
    store.set('road 2', 'open')
    want(store.get('road 1'), 'open')
    want(store.count('open'), 2)
    store.set('road 2', 'closed')
    want(store.count('open'), 1, 'road 2 is closed now.')
    want(store.count('closed'), 1)
    store.set('road 1', 'open')
    want(store.count('open'), 1, 'The same value was written again.')
    want(store.delete('road 1'), True)
    want(store.delete('road 1'), False, 'It was gone already.')
    want(store.count('open'), 0)
    store.set('letters', 0)
    want(store.get('letters'), 0, '0 is a value like any other.')
    want(store.delete('letters'), True)

    store = need('Store')(Clock())
    for key in range(BIG):
        store.set(key, key % 100)
    for i in within(2.5, range(BIG), 'counts', 'If count looks at every key, 40,000 keys mean 40,000 looks for one answer.'):
        store.set(i, 'moved')
        if store.count('moved') != i + 1:
            fail(f'{i + 1} keys were set to \'moved\', but count(\'moved\') gave {store.count("moved")}.')


@stage('taking things back')
def two():
    store = watch('store', 'Store', Clock())
    store.commit.refuses(RuntimeError, why='Nothing is open.')
    store.rollback.refuses(RuntimeError, why='Nothing is open.')
    store.set('a', 1)
    store.set('b', 1)
    store.begin()
    store.set('a', 2)
    store.set('a', 3)
    store.delete('b')
    store.set('c', 1)
    want(store.get('a'), 3)
    want(store.count(1), 1, 'Inside the transaction only c holds 1.')
    store.rollback()
    want(store.get('a'), 1)
    want(store.get('b'), 1, 'It was deleted inside the transaction.')
    want(store.get('c'), None, 'It was new inside the transaction.')
    want(store.count(1), 2)
    want(store.count(3), 0)
    store.rollback.refuses(RuntimeError, why='The transaction is closed.')

    store = watch('store', 'Store', Clock())
    store.set('a', 1)
    store.begin()
    store.set('a', 2)
    store.begin()
    store.set('a', 3)
    store.set('b', 3)
    store.commit()
    want(store.get('a'), 3)
    store.begin()
    store.set('a', 4)
    store.rollback()
    want(store.get('a'), 3, 'Only the last transaction was taken back.')
    store.rollback()
    want(store.get('a'), 1, 'The outer transaction takes back everything, also what the inner one had committed.')
    want(store.get('b'), None, 'The outer transaction takes back everything, also what the inner one had committed.')
    want(store.count(3), 0)
    store.begin()
    store.set('a', 9)
    store.commit()
    want(store.get('a'), 9)
    store.commit.refuses(RuntimeError, why='All transactions are closed.')

    rnd = random.Random(6)
    store, copies, now = need('Store')(Clock()), [], {}
    for _ in range(6000):   # the slow and simple way against yours
        act, key, value = rnd.random(), rnd.choice('abcdef'), rnd.randint(1, 3)
        if act < .15 and len(copies) < 5:
            store.begin()
            copies.append(dict(now))
        elif act < .22 and copies:
            store.commit()
            copies.pop()
        elif act < .30 and copies:
            store.rollback()
            now = copies.pop()
        elif act < .45:
            if store.delete(key) is not (now.pop(key, None) is not None):
                fail(f'In a long mix of calls, delete({key!r}) gave the wrong answer.')
        else:
            store.set(key, value)
            now[key] = value
        got = {k: store.get(k) for k in 'abcdef'}, [store.count(v) for v in (1, 2, 3)]
        right = {k: now.get(k) for k in 'abcdef'}, [list(now.values()).count(v) for v in (1, 2, 3)]
        if got != right:
            fail(f'After a long mix of nested transactions the slate and the counts of 1, 2, 3 are\n    {got}\nbut right is\n    {right}')

    store = need('Store')(Clock())
    for key in range(BIG):
        store.set(key, 1)
    for i in within(2.5, range(20_000), 'small transactions', 'If begin copies the slate, each of them copies 40,000 keys to change one.'):
        store.begin()
        store.set(i, 2)
        store.rollback() if i % 2 else store.commit()
    if store.count(2) != 10_000:
        fail(f'10,000 small transactions were committed, but count(2) gave {store.count(2)}.')


@stage('keys that fade')
def three():
    clock = Clock(100)
    store = watch('store', 'Store', clock)
    store.set('a', 1, ttl=5)
    store.set('b', 1)
    store.set('c', 1, ttl=2)
    clock.to(104)
    want(store.count(1), 2, 'c faded at 102, and nobody has asked for it since.')
    want(store.delete('c'), False, 'c faded at 102.')
    want(store.get('a'), 1, 'It is there until 105.')
    clock.to(105)
    want(store.get('a'), None, '5 seconds have passed.')
    want(store.count(1), 1)
    store.set('d', 1, ttl=5)
    store.set('d', 2)
    store.set('e', 1, ttl=5)
    clock.to(107)
    store.set('e', 1, ttl=50)
    clock.to(120)
    want(store.get('d'), 2, 'The second set had no ttl, so the key stays.')
    want(store.get('e'), 1, 'The second set gave it 50 seconds from 107.')
    want(store.count(1), 2)
    store.set.refuses(ValueError, 'f', 1, ttl=0)
    store.set.refuses(ValueError, 'b', 7, ttl=-3)
    want(store.get('b'), 1, 'A refused set changes nothing.')

    store = watch('store', 'Store', clock)
    clock.to(200)
    store.set('a', 1, ttl=10)
    store.set('b', 1, ttl=30)
    store.set('c', 1)
    store.begin()
    store.set('a', 2)
    store.set('b', 2)
    store.set('c', 2, ttl=5)
    clock.to(215)
    want(store.get('a'), 2, 'Inside the transaction a has no deadline.')
    want(store.get('c'), None, 'Inside the transaction c got 5 seconds.')
    store.rollback()
    want(store.get('a'), None, 'The old value comes back with its old deadline, 210. Now it is 215.')
    want(store.get('b'), 1, 'The old deadline is 230.')
    want(store.get('c'), 1, 'The old value had no deadline.')
    want(store.count(1), 2)
    want(store.count(2), 0)
    clock.to(230)
    want(store.get('b'), None, 'It came back with its old deadline, 230.')
    want(store.count(1), 1)

    store = watch('store', 'Store', clock)
    clock.to(300)
    store.set('a', 1, ttl=10)
    store.begin()
    clock.to(320)
    want(store.count(1), 0, 'a faded at 310.')
    store.set('a', 5)
    store.rollback()
    want(store.get('a'), None, 'a had faded at 310, before this transaction wrote to it. Now it is 320.')
    want(store.count(1), 0)
    want(store.count(5), 0)

    store, clock.now = need('Store')(clock), 0
    for key in range(BIG):
        store.set(key, 'chalk', ttl=key + 1)
    for i in within(2.5, range(BIG), 'counts with deadlines', 'Do not look at every deadline for each answer. Which key fades next?'):
        clock.now = i
        if store.count('chalk') != BIG - i:
            fail(f'40,000 keys fade one by one. After {i} seconds count gave {store.count("chalk")}, but {BIG - i} is right.')


@stage('six clerks at once')
def four():
    store = need('Store')(Clock())
    names = ['Ada', 'Bo', 'Cleo']
    for name in names:
        store.set(name, 100)

    def carry(seed):
        rnd = random.Random(seed)
        for _ in range(6):
            giver, taker = rnd.sample(names, 2)
            store.begin()
            store.set(giver, store.get(giver) - 1)
            store.set('draft', seed)
            store.begin()
            store.set(taker, store.get(taker) + 1)
            store.commit()
            store.delete('draft')
            store.rollback() if rnd.random() < .4 else store.commit()

    def look():
        for _ in range(8):
            if store.get('draft') is not None:
                fail("A thread saw the key 'draft', which exists only inside an open transaction of another thread.")
            store.begin()
            money = [store.get(name) for name in names]
            store.commit()
            if sum(money) != 300:
                fail(f'Clerks move pennies between three people, 300 in all. Another thread saw {money}, which is {sum(money)}.')
    together(*[lambda s=s: carry(s) for s in range(4)], look, look)
    money = [store.get(name) for name in names]
    if sum(money) != 300:
        fail(f'Four threads moved pennies between three people, 300 in all. Now there are {money}, which is {sum(money)}.')
    if [store.count(value) for value in set(money)] != [money.count(value) for value in set(money)]:
        fail(f'After six threads the values are {money}, but count gives other numbers.')

    opened, closed, seen = threading.Event(), threading.Event(), []

    def slow():
        store.begin()
        store.set('Ada', 1)
        opened.set()
        closed.wait(0.3)
        store.rollback()

    def other():
        opened.wait(5)
        try:
            store.rollback()
            seen.append('closed')
        except RuntimeError:
            pass
        seen.append(store.get('Ada'))
    together(slow, other)
    if 'closed' in seen:
        fail('One thread closed the transaction of another thread. Its own rollback should raise RuntimeError, because it has none open.')
    if seen != [money[0]]:
        fail(f'Ada had {money[0]}. One thread wrote 1 in a transaction and took it back. Another thread asked meanwhile and got {seen[0]}.')


run()

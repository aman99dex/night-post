import threading
import time
from collections import Counter

from stages import Clock, blame, fail, need, run, shaken, stage, want, watch, within


def take(queue, body, why='', **options):
    """The next letter must be this one. Returns the receipt."""
    got = queue.take(**options)
    if got is None:
        want(got, ('a receipt', body), why)
    try:
        receipt, there = got
    except (TypeError, ValueError):
        want(got, ('a receipt', body), 'take gives a pair or None.')
    if there != body:
        want(got, (receipt, body), why)
    return receipt


@stage('nothing gets lost')
def one():
    clock = Clock()
    queue = watch('queue', 'Queue', clock, hold=30)
    want(queue.take(), None)
    for body in 'abc':
        queue.send(body)
    first = take(queue, 'a')
    second = take(queue, 'b')
    want(queue.done(second), True)
    clock.to(29)
    third = take(queue, 'c')
    want(queue.take(), None, 'a and c are taken, b is done.')
    clock.to(30)
    again = take(queue, 'a', 'It was taken at 0 and nobody finished it. After 30 seconds it is free again.')
    if again == first:
        fail(f'The letter a was taken twice, and both times the receipt was {first!r}. Every take gives a new receipt.')
    want(queue.done(first), False, 'This receipt is from the first take. Its 30 seconds are over, and somebody else works on the letter now.')
    want(queue.done(third), True)
    want(queue.done(third), False, 'This receipt was used before.')
    clock.to(59)
    want(queue.take(), None, 'a was taken again at 30, so it is held until 60. The old receipt must not free it or finish it.')
    want(queue.done(again), True)
    clock.to(500)
    want(queue.take(), None, 'Every letter is done.')

    queue = watch('queue', 'Queue', clock, hold=10)
    clock.to(0)
    for body in ('a', 'b', 'c'):
        queue.send(body)
    late = take(queue, 'a')
    clock.to(12)
    want(queue.done(late), False, 'The 10 seconds were over at 10, also when nobody else has taken the letter yet.')
    take(queue, 'a', 'a came back at 10. It was sent before b, so it comes first.')
    take(queue, 'b')
    queue.send(None)
    take(queue, 'c')
    take(queue, None, 'None can be the body of a letter.')


@stage('give back, delay, side shelf')
def two():
    clock = Clock()
    queue = watch('queue', 'Queue', clock, hold=30)
    for body in 'ab':
        queue.send(body)
    queue.send('later', delay=10)
    queue.send('c')
    a = take(queue, 'a')
    want(queue.give_back(a), True)
    want(queue.give_back(a), False, 'The letter was given back already.')
    a = take(queue, 'a', 'It was given back without a delay and has its old place in the row.')
    want(queue.give_back(a, delay=5), True)
    want(queue.done(a), False, 'The letter was given back, so this receipt is worth nothing.')
    take(queue, 'b', 'a is free again at 5, now it is 0.')
    clock.to(9)
    take(queue, 'a')
    take(queue, 'c', "'later' was sent with a delay of 10 seconds, now it is 9.")
    want(queue.take(), None)
    queue.send('d')
    clock.to(10)
    take(queue, 'later', 'It was sent before d, and now it is free.')
    take(queue, 'd')

    queue = watch('queue', 'Queue', clock, hold=10, tries=2)
    clock.to(100)
    queue.send('bad')
    queue.send('slow')
    queue.send('good')
    queue.give_back(take(queue, 'bad'))
    bad = take(queue, 'bad', 'This is the second of 2 tries.')
    want(queue.dead(), [], 'The second try is still running.')
    take(queue, 'slow')
    good = take(queue, 'good')
    want(queue.give_back(bad), True)
    want(queue.dead(), ['bad'], 'It was taken 2 times and not done.')
    want(queue.done(good), True)
    clock.to(110)
    slow = take(queue, 'slow')
    want(queue.dead(), ['bad'])
    clock.to(120)
    want(queue.dead(), ['bad', 'slow'], 'The second hold of slow ended at 120.')
    want(queue.done(slow), False)
    want(queue.take(), None, 'Letters on the side shelf never come back.')

    queue, clock.now = need('Queue')(clock, hold=1000), 0
    for i in range(20_000):
        queue.send(i, delay=500 if i % 2 else 0)
    for i in range(0, 20_000, 2):
        queue.take()
    for i in within(2.5, range(20_000), 'letters', 'If take looks at every letter that is held or delayed, 20,000 of them mean 20,000 looks for one letter.'):
        queue.send(-i)
        receipt, body = queue.take() or (None, 'nothing')
        if body != -i or not queue.done(receipt):
            fail(f'20,000 letters are held or delayed. One more was sent, and take gave {body!r} instead of it.')
    clock.now = 500
    got = [(queue.take() or (0, None))[1] for _ in range(10_001)]
    if got != list(range(1, 20_000, 2)) + [None]:
        fail('10,000 letters were delayed until 500. At 500 they should come one by one in the order in which they were sent.')


@stage('one after the other for each key')
def three():
    clock = Clock()
    queue = watch('queue', 'Queue', clock, hold=10, tries=2)
    for body, key in [('A1', 'Ada'), ('A2', 'Ada'), ('B1', 'Bo'), ('x', None), ('y', None), ('A3', 'Ada'), ('B2', 'Bo')]:
        queue.send(body, key=key) if key else queue.send(body)
    a1 = take(queue, 'A1')
    b1 = take(queue, 'B1', 'A1 is still taken, so A2 must wait. B1 has another key.')
    take(queue, 'x', 'A2 waits for A1.')
    take(queue, 'y', 'x is taken, but letters without a key wait for nobody.')
    want(queue.take(), None, 'A1 and B1 are not done, so the others with these keys must wait.')
    want(queue.done(b1), True)
    b2 = take(queue, 'B2', 'B1 is done.')
    want(queue.give_back(a1, delay=5), True)
    want(queue.take(), None, 'A1 comes back at 5. Until then all later letters of Ada must wait, or they would overtake it.')
    clock.to(5)
    take(queue, 'A1')
    want(queue.done(b2), True)
    want(queue.take(), None)
    clock.to(15)
    a2 = take(queue, 'A2', 'A1 was taken 2 times and went to the side shelf at 15, so the next letter of Ada can come.')
    want(queue.dead(), ['A1'], 'x and y were taken once, so they may come again.')
    take(queue, 'x')
    take(queue, 'y')
    want(queue.done(a2), True)
    take(queue, 'A3', 'A2 is done.')

    queue = watch('queue', 'Queue', clock, hold=10)
    clock.to(100)
    queue.send('A1', key='Ada', delay=20)
    queue.send('A2', key='Ada')
    queue.send('A3', key='Ada', delay=30)
    want(queue.take(), None, 'A1 is delayed until 120. A2 must not overtake it.')
    clock.to(120)
    want(queue.done(take(queue, 'A1')), True)
    want(queue.done(take(queue, 'A2')), True)
    want(queue.take(), None, 'A3 was sent at 100 with a delay of 30.')
    clock.to(130)
    take(queue, 'A3')

    queue = need('Queue')(clock, hold=1000)
    for i in range(20_000):
        queue.send(i, key='Ada')
    first, _ = queue.take()
    for i in within(2.5, range(20_000), 'letters', 'If take walks over all letters that wait behind one key, 20,000 of them mean 20,000 looks for one letter.'):
        queue.send('x', key=f'key {i}')
        receipt, body = queue.take() or (None, 'nothing')
        if body != 'x' or not queue.done(receipt):
            fail(f'20,000 letters wait behind the key Ada. One more came with another key, and take gave {body!r} instead of it.')
    queue.done(first)
    for i in range(1, 20_000):
        receipt, body = queue.take() or (None, 'nothing')
        if body != i:
            fail(f'All letters have the key Ada. Letter {i} should come now, but take gave {body!r}.')
        queue.done(receipt)


class Clerk(threading.Thread):
    """Calls take(wait=...) once in its own thread and measures."""

    def __init__(self, queue, wait):
        super().__init__(daemon=True)
        self.queue, self.wait, self.got, self.error = queue, wait, 'nothing yet', None
        self.start()

    def run(self):
        begin = time.monotonic()
        try:
            self.got = self.queue.take(wait=self.wait)
        except Exception as e:
            self.error = e
        self.seconds = time.monotonic() - begin

    def result(self, story):
        self.join(5)
        if self.is_alive():
            fail(story, 'take did not come back within 5 seconds.')
        if self.error:
            raise self.error
        return self.got and self.got[1]


@stage('clerks who wait')
def four():
    queue = need('Queue')(hold=30)
    story = 'The queue is empty, and a thread calls take(wait=0.2).'
    clerk = Clerk(queue, 0.2)
    if clerk.result(story) is not None or clerk.seconds < 0.17:
        fail(story, f'It got {clerk.got!r} after {clerk.seconds:.2f} seconds. It should get None after 0.2 seconds.')

    story = 'A thread calls take(wait=4) on an empty queue. Then a letter is sent.'
    clerk = Clerk(queue, 4)
    time.sleep(0.05)
    queue.send('a')
    if clerk.result(story) != 'a' or clerk.seconds > 3:
        fail(story, f'It got {clerk.got!r} after {clerk.seconds:.2f} seconds. It should get the letter at once.')

    story = 'A letter was taken with hold=0.2 and nobody finished it. Another thread calls take(wait=4).'
    queue = need('Queue')(hold=0.2)
    queue.send('a')
    queue.take()
    clerk = Clerk(queue, 4)
    if clerk.result(story) != 'a' or clerk.seconds > 3:
        fail(story, f'It got {clerk.got!r} after {clerk.seconds:.2f} seconds. It should wake up when the hold ends, after 0.2 seconds.')

    story = 'A thread calls take(wait=4) on an empty queue. Then a letter is sent with delay=0.2.'
    queue = need('Queue')(hold=30)
    clerk = Clerk(queue, 4)
    time.sleep(0.05)
    queue.send('a', delay=0.2)
    if clerk.result(story) != 'a' or not 0.17 < clerk.seconds < 3:
        fail(story, f'It got {clerk.got!r} after {clerk.seconds:.2f} seconds. It should wake up when the delay ends.')

    for name in ('done', 'give_back'):
        story = f'A1 and A2 have the same key. A1 is taken, and a thread calls take(wait=4). Then {name} is called for A1.'
        queue = need('Queue')(hold=30)
        queue.send('A1', key='Ada')
        queue.send('A2', key='Ada')
        receipt, _ = queue.take()
        clerk = Clerk(queue, 4)
        time.sleep(0.05)
        getattr(queue, name)(receipt)
        right = 'A2' if name == 'done' else 'A1'
        if clerk.result(story) != right or clerk.seconds > 3:
            fail(story, f'It got {clerk.got!r} after {clerk.seconds:.2f} seconds. It should get {right} at once.')

    looks = [0]

    def counting():
        looks[0] += 1
        return time.monotonic()
    queue = need('Queue')(counting, hold=30)
    queue.send('a', delay=30)
    clerk = Clerk(queue, 1)
    clerk.result('take(wait=1)')
    if looks[0] > 15:
        fail(f'During one take(wait=1) your code looked at the clock {looks[0]} times. It should sleep until something can happen.')

    queue = need('Queue')(hold=30)
    queue.send('last')
    clerks = [Clerk(queue, 4) for _ in range(3)]
    time.sleep(0.05)
    queue.send('over')
    queue.close()
    got = [clerk.result('Three threads wait in take(wait=4), then close() is called.') for clerk in clerks]
    if Counter(got) != Counter(['last', 'over', None]) or max(clerk.seconds for clerk in clerks) > 3:
        fail(f'Three threads called take(wait=4). Two letters were sent, then close() was called. They got {got} after {max(c.seconds for c in clerks):.1f} seconds at most. Two letters and one None should come at once.')
    try:
        queue.send('late')
    except RuntimeError:
        pass
    else:
        fail('send() worked after close(). It should raise RuntimeError.')

    crowd()


def crowd():
    queue, finished, order, lock = need('Queue')(hold=30), Counter(), {}, threading.Lock()
    trouble, total = [], 60

    def sender(s):
        for i in range(total // 3):
            for _ in range(500):   # send just when the letter before is finished: that is the dangerous moment
                if s == 0 or i == 0 or finished[s, i - 1]:
                    break
                time.sleep(0.001)
            queue.send((s, i), key=s if s else None)

    def worker():
        try:
            while True:
                with lock:
                    if sum(finished.values()) >= total:
                        return
                got = queue.take(wait=0.05)
                if got is None:
                    continue
                receipt, (s, i) = got
                with lock:
                    order.setdefault(s, []).append(i)
                    finished[s, i] += 1
                if queue.done(receipt) is not True:
                    trouble.append('done gave False for a letter that was taken a moment ago')
        except Exception as e:
            trouble.append(blame(e))
    with shaken():
        threads = [threading.Thread(target=sender, args=(s,), daemon=True) for s in range(3)]
        threads += [threading.Thread(target=worker, daemon=True) for _ in range(5)]
        for t in threads:
            t.start()
        for t in threads:
            t.join(5)
    story = f'3 threads sent {total} letters, 5 threads took them.'
    if trouble:
        fail(story, trouble[0])
    if set(finished.values()) != {1} or len(finished) != total:
        twice = sum(n > 1 for n in finished.values())
        fail(story, f'{total - len(finished)} letters never came, and {twice} came more than once.')
    for s in (1, 2):
        if order[s] != sorted(order[s]):
            fail(story, f'The letters with the key {s} came in the order {order[s]}.')


run()

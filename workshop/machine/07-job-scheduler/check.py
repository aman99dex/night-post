import threading
import time

from stages import blame, fail, need, run, shaken, stage


def go(plan, seconds=5):
    """plan.run(), but a plan that never comes back is an answer too."""
    box = {}

    def work():
        try:
            box['result'] = plan.run()
        except Exception as e:
            box['error'] = e
    t = threading.Thread(target=work, daemon=True)
    t.start()
    t.join(seconds)
    if t.is_alive():
        fail(f'run() did not come back after {seconds} seconds. Is there a job that nobody ever starts, or a thread that nobody wakes?')
    if 'error' in box:
        raise box['error']
    return box['result']


def results(plan, wanted, story):
    try:
        got = go(plan)
    except Exception as e:
        if type(e).__name__ == 'Wrong':
            raise
        fail(story, f'run() raised {blame(e)}')
    if got != wanted:
        shown = {k: got.get(k) for k in wanted if got.get(k) != wanted[k]} if isinstance(got, dict) and len(wanted) > 12 else got
        fail(story, f'run() gave {str(shown)[:300]}', f'right is {str(wanted)[:300]}')


class Either:
    """Equal to any of these. The task does not say which of two ready jobs goes first."""

    def __init__(self, *values):
        self.values = values

    def __eq__(self, other):
        return other in self.values

    def __repr__(self):
        return ' or '.join(map(repr, self.values))


def refused(jobs, why):
    """jobs: name -> needs. run() must raise ValueError before any work."""
    plan, did = need('Plan')(), []
    try:
        for name, after in jobs.items():
            plan.add(name, lambda name=name: did.append(name), after=after)
        go(plan)
    except ValueError:
        if did:
            fail(f'The plan {jobs} raised ValueError, but {did} had been done before. Check the plan first.', why)
        return
    except RecursionError:
        fail(f'The plan {jobs} ended in a RecursionError. It should raise ValueError.', why)
    fail(f'The plan {jobs} was accepted. It should raise ValueError.', why)


@stage('the right order')
def one():
    plan, did = need('Plan')(), []
    jobs = {'lists': ['ink', 'paper'], 'ink': ['stove'], 'stove': [], 'paper': [], 'doors': ['lists', 'snow'], 'snow': []}
    for name, after in jobs.items():
        plan.add(name, lambda name=name: did.append(name), after=after)
    results(plan, dict.fromkeys(jobs, 'done'), f'The plan is {jobs}.')
    if sorted(did) != sorted(jobs):
        fail(f'The plan is {jobs}. Each job must run once, but these ran: {did}')
    for name, after in jobs.items():
        for before in after:
            if did.index(before) > did.index(name):
                fail(f'{name!r} needs {before!r}, but the jobs ran in this order: {did}')
    refused({'ink': ['stove']}, 'Nobody added a job called stove.')
    refused({'snow': [], 'a': ['c'], 'b': ['a'], 'c': ['b']}, 'a waits for c, c waits for b, b waits for a.')
    refused({'snow': [], 'a': ['a']}, 'a waits for itself.')
    refused({'a': ['b'], 'b': ['a'], 'z': ['a']}, 'a and b wait for each other.')
    plan = need('Plan')()
    plan.add('stove', lambda: None)
    try:
        plan.add('stove', lambda: None)
    except ValueError:
        pass
    else:
        fail("add('stove', ...) worked twice. The second one should raise ValueError.")
    plan, did = need('Plan')(), []
    for i in range(3000):
        plan.add(i, lambda i=i: did.append(i), after=[i + 1] if i < 2999 else [])
    results(plan, dict.fromkeys(range(3000), 'done'), 'A chain of 3,000 jobs, where each one needs the next.')
    if did != list(range(2999, -1, -1)):
        fail('A chain of 3,000 jobs, where each one needs the next: the order was wrong, or a job did not run exactly once.')


class Flaky:
    """Fails a few times, and remembers when it was called."""

    def __init__(self, failures):
        self.failures, self.times = failures, []

    def __call__(self):
        self.times.append(time.monotonic())
        if len(self.times) <= self.failures:
            raise OSError('the stove is cold')


@stage('failures and new tries')
def two():
    plan, did = need('Plan')(), []
    plan.add('stove', Flaky(99))
    plan.add('ink', lambda: did.append('ink'), after=['stove'])
    plan.add('lists', lambda: did.append('lists'), after=['paper', 'ink'])
    plan.add('paper', lambda: did.append('paper'))
    plan.add('snow', lambda: did.append('snow'))
    results(plan, {'stove': 'failed', 'ink': 'skipped', 'lists': 'skipped', 'paper': 'done', 'snow': 'done'},
            'The stove fails. The ink needs the stove, and the lists need the ink and the paper.')
    if sorted(did) != ['paper', 'snow']:
        fail(f'The stove fails, so only paper and snow should be done. These jobs ran: {did}')

    for failures, tries, right in [(0, 3, 1), (2, 3, 3), (3, 4, 4), (9, 3, 3), (1, 1, 1)]:
        plan, stove, did = need('Plan')(), Flaky(failures), []
        plan.add('stove', stove, tries=tries, wait=0.04)
        plan.add('ink', lambda: did.append('ink'), after=['stove'])
        well = failures < tries
        story = f'The stove would fail {failures} times and may try {tries} times.'
        results(plan, {'stove': 'done' if well else 'failed', 'ink': 'done' if well else 'skipped'}, story)
        if len(stove.times) != right:
            fail(story, f'It was called {len(stove.times)} times, but {right} is right.')
        gaps = [b - a for a, b in zip(stove.times, stove.times[1:])]
        for gap, least in zip(gaps, [0.04, 0.08, 0.16]):
            if gap < least * .85 or gap > least + 3:
                fail(story, f'With wait=0.04 the pauses should be 0.04, 0.08, 0.16 seconds. They were {", ".join(f"{g:.3f}" for g in gaps)}.')


@stage('several workers')
def three():
    plan, door = need('Plan')(workers=3), threading.Barrier(3)
    for name in 'abc':
        plan.add(name, lambda: door.wait(4))
    results(plan, dict.fromkeys('abc', 'done'), 'With 3 workers, three jobs wait inside for each other. They can only finish when all three run at the same time.')

    for _ in range(3):
        plan, did, door = need('Plan')(workers=6), [], threading.Barrier(6)

        def end_together(name):
            door.wait(3)
            did.append(name)
        for name in 'abcdef':
            plan.add(name, lambda name=name: end_together(name))
        plan.add('x', lambda: did.append('x'), after='abcdef')
        plan.add('y', lambda: did.append('y'), after='ace')
        plan.add('z', lambda: did.append('z'), after='xy')
        with shaken():
            results(plan, dict.fromkeys('abcdefxyz', 'done'), 'Six jobs finish at the same moment, and x needs all of them.')
        if sorted(did) != sorted('abcdefxyz'):
            fail(f'Six jobs finish at the same moment, and x needs all of them. Every job must run exactly once, but these ran: {did}')
        if not set('abcdef') <= set(did[:did.index('x')]) or did[-1] != 'z':
            fail(f'x needs a to f, z needs x and y. The jobs ran in this order: {did}')

    plan, sign = need('Plan')(workers=2), threading.Event()

    def long_job():
        if not sign.wait(4):
            raise TimeoutError
    plan.add('long', long_job)
    plan.add('stove', lambda: None)
    plan.add('ink', sign.set, after=['stove'])
    results(plan, {'long': 'done', 'stove': 'done', 'ink': 'done'},
            'With 2 workers: a long job runs, and the stove is done quickly. Then the ink must start at once, while the long job still runs. Here the long job waits for a sign from the ink. (The ink does not need the long job.)')

    for workers in (1, 4):
        plan, lock, now, most = need('Plan')(workers=workers), threading.Lock(), [0], [0]

        def work():
            with lock:
                now[0] += 1
                most[0] = max(most[0], now[0])
            time.sleep(0.005)
            with lock:
                now[0] -= 1
        for i in range(24):
            plan.add(i, work)
        results(plan, dict.fromkeys(range(24), 'done'), f'24 small jobs with {workers} workers.')
        if most[0] > workers:
            fail(f'With {workers} workers, {most[0]} jobs ran at the same time.')


@stage('waiting without a worker, and a polite stop')
def four():
    plan, did = need('Plan')(workers=1), []
    stove = Flaky(1)

    def light():
        did.append('stove')
        stove()
    plan.add('stove', light, tries=2, wait=0.4)
    plan.add('snow', lambda: did.append('snow'))
    plan.add('paper', lambda: did.append('paper'), after=['snow'])
    results(plan, dict.fromkeys(['stove', 'snow', 'paper'], 'done'), 'One worker. The stove fails once and tries again after 0.4 seconds.')
    if did[-1] != 'stove' or len(did) != 4:
        fail(f'One worker. The stove fails once and tries again after 0.4 seconds. Snow and paper should be done during that pause, but the order was {did}.')

    plan, stove = need('Plan')(workers=2), Flaky(9)

    def stop_soon():
        for _ in range(400):
            if stove.times:
                break
            time.sleep(0.005)
        time.sleep(0.05)
        plan.stop()
    plan.add('stove', stove, tries=5, wait=60)
    plan.add('ink', lambda: None, after=['stove'])
    threading.Thread(target=stop_soon, daemon=True).start()
    results(plan, {'stove': 'failed', 'ink': 'skipped'}, 'The stove failed and would try again after 60 seconds. Then another thread calls stop().')

    plan, did = need('Plan')(workers=1), []

    def bell():
        did.append('bell')
        plan.stop()
    plan.add('bell', bell)
    plan.add('snow', lambda: did.append('snow'))
    plan.add('ink', lambda: did.append('ink'), after=['bell'])
    results(plan, {'bell': 'done', 'snow': Either('skipped', 'done'), 'ink': 'skipped'},
            "One worker. The job 'bell' calls stop() itself and then finishes.")
    if did[-1] != 'bell':
        fail(f"The job 'bell' called stop(). After that nothing may start, but these jobs ran: {did}")

    plan, inside, stopped = need('Plan')(workers=2), threading.Event(), threading.Event()

    def long_job():
        inside.set()
        stopped.wait(3)
        time.sleep(0.05)

    def broken():
        inside.wait(3)
        plan.stop()
        stopped.set()
        raise OSError
    plan.add('long', long_job)
    plan.add('broken', broken, tries=3, wait=0.01)
    plan.add('ink', lambda: None, after=['long'])
    results(plan, {'long': 'done', 'broken': 'failed', 'ink': 'skipped'},
            "Two workers. While 'long' runs, 'broken' calls stop() and then fails. It had 3 tries, but no new try may start. 'long' may finish.")


run()

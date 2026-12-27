import math
import random
import re
from fractions import Fraction

from checker import done, load, need, step

task = load()


def exact(readings):
    """Mean and deviation without rounding until the last step."""
    xs = [Fraction(x) for x in readings]
    mean = sum(xs) / len(xs)
    return float(mean), math.sqrt(sum((x - mean) ** 2 for x in xs) / (len(xs) - 1))


def collect(readings):
    r = task.Readings()
    for x in readings:
        r.add(x)
    return r


def compare(r, readings, what):
    mean, deviation = exact(readings)
    try:
        got = r.mean, r.deviation
    except ValueError as error:
        need(False, f'{what}: {error}. The square root of a negative number, although a sum of squares is never negative')
    need(r.count == len(readings), f'{what}: count is {r.count}, expected {len(readings)}')
    need(math.isclose(got[0], mean, rel_tol=1e-12), f'{what}: the mean is {got[0]!r}, expected {mean!r}')
    need(math.isclose(got[1], deviation, rel_tol=1e-6), f'{what}: the deviation is {got[1]!r}, expected {deviation!r}')


def line_exact(times, values):
    ts, vs = [Fraction(t) for t in times], [Fraction(v) for v in values]
    mt, mv = sum(ts) / len(ts), sum(vs) / len(vs)
    return float(sum((t - mt) * (v - mv) for t, v in zip(ts, vs)) / sum((t - mt) ** 2 for t in ts))


@step('small numbers')
def _():
    with open('task.py', encoding='utf-8') as f:
        used = re.search(r'^\s*(from|import)\b.*\bstatistics\b', f.read(), re.M)
    need(not used, 'the module statistics does the work here. Write the arithmetic yourself')
    compare(collect([2, 4, 4, 4, 5, 5, 7, 9]), [2, 4, 4, 4, 5, 5, 7, 9], 'the readings 2 4 4 4 5 5 7 9')
    need(collect([]).deviation == 0 and collect([7.5]).deviation == 0, 'with fewer than two readings the deviation should be 0.0')
    need(collect([7.5]).mean == 7.5, 'the mean of one reading is that reading')
    need(math.isclose(task.trend([0, 1, 2, 3], [1, 3, 5, 7]), 2), f'trend([0, 1, 2, 3], [1, 3, 5, 7]) is {task.trend([0, 1, 2, 3], [1, 3, 5, 7])}, expected 2')


@step('big readings that are almost equal')
def _():
    for base in (1e9, 1e6):
        for seed in range(5):
            rnd = random.Random(seed)
            readings = [base + rnd.gauss(0, 0.5) for _ in range(2000)]
            compare(collect(readings), readings, f'readings near {base:,.0f} with a spread of about 0.5')


@step('nothing is kept')
def _():
    r = collect([float(i) for i in range(500)])
    kept = [name for name, value in vars(r).items() if hasattr(value, '__len__')] if hasattr(r, '__dict__') else []
    need(not kept, f'a Readings object holds a collection: {kept}. A night has too many readings for that')


@step('two huts are joined')
def _():
    rnd = random.Random(3)
    a = [1e9 + rnd.gauss(0, 0.5) for _ in range(300)]
    b = [1e9 + rnd.gauss(6, 2.0) for _ in range(900)]
    for one, two, what in ((a, b, 'two groups joined'), (a, [], 'joined with an empty group'), ([], b, 'an empty group joined with a full one')):
        left, right = collect(one), collect(two)
        left.join(right)
        compare(left, one + two, what)
        need(right.count == len(two), f'{what}: join changed the other object')
    left.add(1e9)
    compare(left, b + [1e9], 'one more reading after the join')
    empty = task.Readings()
    empty.join(task.Readings())
    need((empty.count, empty.deviation) == (0, 0), 'two empty groups joined should still be empty')


@step('a trend over real timestamps')
def _():
    for seed in range(5):
        rnd = random.Random(seed)
        start = 1_800_000_000 + seed / 4  # with parts of a second, as time.time() gives them
        times = [start + i for i in range(600)]
        values = [1e9 + 0.003 * i + rnd.gauss(0, 0.2) for i in range(600)]
        want, got = line_exact(times, values), task.trend(times, values)
        need(math.isclose(got, want, rel_tol=1e-6), f'ten minutes of readings: the slope is {got!r}, expected {want!r}. '
             'Agnes sees a storm that is not there, or misses one that is')


done()

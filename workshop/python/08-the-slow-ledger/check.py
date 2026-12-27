import random
import time

from checker import done, load, need, step

task = load()
LETTERS = 'abcdefghijklmnopqrstuvwxyz'


def expected(lines):
    totals, seen, best, lead = {}, set(), None, 0
    for line in lines:
        number, town, pence = line.split(';')
        if number in seen:
            continue
        seen.add(number)
        town = town.strip().lower()
        totals[town] = totals.get(town, 0) + int(pence)
        if best is None or (-totals[town], town) < (-totals[best], best):
            lead += town != best
            best = town
    names = sorted(totals)
    seal = sum(6 * (LETTERS.find(c) + 1) * i for i, c in enumerate(''.join(names), 1)) % 9973
    return {'totals': {t: totals[t] for t in names}, 'seal': seal, 'lead': lead}


def day(count, towns, seed):
    rnd = random.Random(seed)
    names = [''.join(rnd.choices(LETTERS, k=6)) for _ in range(towns)]
    lines = [f'{i:07};{rnd.choice(names).title()} ;{rnd.randint(1, 500)}' for i in range(count)]
    lines += rnd.sample(lines, count // 10)
    rnd.shuffle(lines)
    return lines


def compare(lines, what):
    got, want = task.report(lines), expected(lines)
    need(isinstance(got, dict) and got.keys() == want.keys(), f'report should return a dict with {list(want)}, but it returned {got!r:.100}')
    for key in want:
        need(got[key] == want[key], f'{key} is wrong for {what}: {got[key]!r:.150}, expected {want[key]!r:.150}')
    need(list(got['totals']) == list(want['totals']), 'the towns in totals should be in the order of the alphabet')


@step('small days: every answer stays the same')
def _():
    compare([], 'a day without lines')
    compare(['1;Hollin ;5', '2;Brae;5', '1;Hollin ;5', '3;Hollin;1', '4;Brae;1', '5; brae;1'], 'a day where two towns are level')
    for seed in range(30):
        compare(day(60, 5, seed), f'small day number {seed}')


def seconds(work, lines, times):
    start = time.process_time()  # other programs on the computer do not count
    for _ in range(times):
        work(lines)
    return (time.process_time() - start) / times


@step('the feast day')
def _():
    lines = day(8000, 700, 1)
    good, used = seconds(expected, lines, 20), seconds(task.report, lines, 1)
    need(used <= 25 * good, f'report needed {used:.2f} seconds of processor time for 8,000 lines. '
         f'A good version needs {good:.2f} on this computer, and {25 * good:.2f} is allowed.\n'
         'Find out where the time goes: python -m cProfile -s tottime task.py')
    compare(lines, 'the feast day')


done()

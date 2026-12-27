import gc
import io
import itertools
import tracemalloc

from checker import done, load, need, step

task = load()
LINES, LIMIT = 15_000, 200_000
TOWNS = ['Hollin', 'Aldgate', 'Brae', 'Fenn', 'Merrow']


def line(i):
    return TOWNS[i % 5], 1 + i * 7919 % 2000


with open('small.log', 'w', encoding='utf-8') as f:
    f.write('Hollin,120\n\nAldgate,30\nHollin,60\n')
with open('long.log', 'w', encoding='utf-8') as f:
    f.writelines(f'{town},{grams}\n' for town, grams in map(line, range(LINES)))


def peak(work):
    """The result of work(), and the most memory it held at one moment, in bytes."""
    tracemalloc.start()
    try:
        return work(), tracemalloc.get_traced_memory()[1]
    finally:
        tracemalloc.stop()


def small(name, bytes_):
    need(bytes_ <= LIMIT, f'{name} held {bytes_ / 1000:,.0f} KB at its peak for a log of {LINES:,} lines. '
         f'The lamp room has {LIMIT / 1000:.0f} KB')


@step('a short log gives the right answers')
def _():
    got = list(task.entries('small.log'))
    need(got == [('Hollin', 120), ('Aldgate', 30), ('Hollin', 60)], f'entries gave {got}')
    need(task.by_town(got) == {'Hollin': 180, 'Aldgate': 30}, f'by_town gave {task.by_town(got)}')
    need(task.summary(got) == (3, 120, 70.0), f'summary gave {task.summary(got)}, expected (3, 120, 70.0)')


@step('the first entry arrives early')
def _():
    def first():
        log = iter(task.entries('long.log'))
        one = next(log)
        if hasattr(log, 'close'):
            log.close()
        return one
    got, used = peak(first)
    need(got == line(0), f'the first entry is {got}, expected {line(0)}')
    small('entries, asked for the first entry only,', used)


@step('the log is closed when nobody reads on')
def _():
    log = iter(task.entries('small.log'))
    next(log)
    if hasattr(log, 'close'):
        log.close()
    left = [f for f in gc.get_objects() if isinstance(f, io.TextIOBase) and not f.closed and str(getattr(f, 'name', '')).endswith('small.log')]
    need(not left, 'the reader stopped early and closed the generator, but the log file is still open. Use with, '
         'around the loop that gives the entries' if hasattr(log, 'close') else
         'the reader stopped early, but the log file is still open, and what entries returned has no close(). A generator has one')


@step('entries that can be walked only once')
def _():
    def once():
        yield from [('Hollin', 100), ('Brae', 300), ('Hollin', 50)]
    need(task.by_town(once()) == {'Hollin': 150, 'Brae': 300}, f'by_town gave {task.by_town(once())}')
    try:
        got = task.summary(once())
    except (TypeError, ValueError, ZeroDivisionError) as error:
        need(False, f'summary failed on a generator: {error}. After one walk there is nothing left in it, and it has no length')
    need(got == (3, 300, 150.0), f'summary gave {got} for a generator, expected (3, 300, 150.0). '
         'Its entries are gone after the first walk')


@step('a night without parcels')
def _():
    for nothing in ([], (e for e in ())):
        try:
            got = task.summary(nothing)
        except (ValueError, ZeroDivisionError) as error:
            need(False, f'summary failed for a night without parcels: {error}')
        need(got == (0, 0, 0.0), f'summary gave {got} for no entries, expected (0, 0, 0.0)')


@step('the long night fits into the lamp room')
def _():
    totals, used = peak(lambda: task.by_town(task.entries('long.log')))
    small('by_town', used)
    want = {t: sum(g for _, g in itertools.islice(map(line, range(LINES)), i, None, 5)) for i, t in enumerate(TOWNS)}
    need(totals == want, 'by_town is small now, but its totals for the long log are wrong')
    (count, heaviest, mean), used = peak(lambda: task.summary(task.entries('long.log')))
    small('summary', used)
    need((count, heaviest) == (LINES, 2000) and abs(mean - sum(want.values()) / LINES) < 1e-6,
         f'summary is small now, but wrong for the long log: {(count, heaviest, mean)}')


done()

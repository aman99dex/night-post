from checker import done, load, need, step

task = load()


@step('two equal stamps are equal')
def _():
    a, b = task.Stamp(3, 'Hollin'), task.Stamp(3, 'Hollin')
    need(a == b, 'Stamp(3, "Hollin") == Stamp(3, "Hollin") is False. The class does not say how to compare two stamps')
    need(a != task.Stamp(4, 'Hollin'), 'stamps from different days are equal')
    need('Hollin' in repr(a), f'printing a stamp shows {a!r}, which helps nobody. A dataclass writes a good __repr__')


@step('a stamp finds its entry in a dict')
def _():
    try:
        letters = {task.Stamp(3, 'Hollin'): 17}
    except TypeError as error:
        need(False, f'a stamp cannot be a dict key: {error}. A class with __eq__ that can still change gets no __hash__')
    need(letters.get(task.Stamp(3, 'Hollin')) == 17, 'an equal stamp does not find the entry. Equal things need equal hashes')


@step('a stamp cannot be changed')
def _():
    stamp = task.Stamp(3, 'Hollin')
    try:
        stamp.day = 9
    except AttributeError:
        return
    need(False, 'stamp.day = 9 worked. If this stamp is a dict key, its entry can never be found again')


@step('stamps can be sorted by day, then town')
def _():
    stamps = [task.Stamp(12, 'Brae'), task.Stamp(3, 'Hollin'), task.Stamp(3, 'Aldgate')]
    try:
        got = [(s.day, s.town) for s in sorted(stamps)]
    except TypeError as error:
        need(False, f'sorted(stamps) fails: {error}')
    need(got == [(3, 'Aldgate'), (3, 'Hollin'), (12, 'Brae')], f'sorted(stamps) gives {got}')


@step('every slip has its own notes')
def _():
    stamp = task.Stamp(3, 'Hollin')
    a, b = task.Slip('Bram', 120, stamp), task.Slip('Nell', 80, stamp)
    a.notes.append('fragile')
    need(b.notes == [], f'a note for Bram was added, and the slip for Nell now says {b.notes}. They share one list')
    need(task.Slip('Pim', 5, stamp, ['wet']).notes == ['wet'], 'notes given as the fourth argument are lost')


@step('grams can change, but a slip starts with a real weight')
def _():
    stamp = task.Stamp(3, 'Hollin')
    slip = task.Slip('Bram', 120, stamp)
    slip.grams = 130
    need(slip.grams == 130, 'slip.grams = 130 had no effect')
    for grams in (0, -5):
        try:
            task.Slip('Bram', grams, stamp)
        except ValueError:
            continue
        need(False, f'a slip with {grams} grams was accepted. Raise ValueError')


@step('a slip is small, and knows its fields')
def _():
    slip = task.Slip('Bram', 120, task.Stamp(3, 'Hollin'))
    try:
        slip.gramms = 3
    except AttributeError:
        pass
    else:
        need(False, 'slip.gramms = 3 worked. The typing mistake made a new field, and grams is still 120')
    need(not hasattr(slip, '__dict__'), 'a slip still has a __dict__')


done()

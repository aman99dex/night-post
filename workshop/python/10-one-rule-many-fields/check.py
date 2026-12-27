import functools
import gc
import weakref

from checker import done, load, need, step

task = load()


class Clock:
    hour = task.Between(0, 23)
    minute = task.Between(0, 59)

    def __init__(self, hour=0, minute=0, parts=()):
        self.hour = hour
        self.minute = minute
        self.parts = list(parts)


class Scale:
    grams = task.Between(1, 30000)


@step('two clocks show two times')
def _():
    a, b = Clock(3, 15), Clock(22, 40)
    got = (a.hour, a.minute, b.hour, b.minute)
    need(got == (3, 15, 22, 40), f'one clock was set to 3:15 and then another to 22:40. They now show {got[0]}:{got[1]:02} and {got[2]}:{got[3]:02}')


@step('limits hold, and the message says where')
def _():
    clock = Clock(3, 15)
    for name, value in (('hour', 24), ('hour', -1), ('minute', 60)):
        try:
            setattr(clock, name, value)
        except ValueError as error:
            need(name in str(error), f'clock.{name} = {value} was refused, but the message does not say which field: {error}')
        else:
            need(False, f'clock.{name} = {value} was accepted')
    need((clock.hour, clock.minute) == (3, 15), 'a refused value changed the clock')
    clock.hour, clock.minute = 23, 0
    need((clock.hour, clock.minute) == (23, 0), 'the limits themselves, 23 and 0, should be allowed')


@step('a field that was never set')
def _():
    try:
        got = Scale().grams
    except AttributeError:
        need(getattr(Scale(), 'grams', None) is None, 'getattr with a default should give the default')
        return
    except KeyError as error:
        need(False, f'reading a field that was never set raised KeyError {error}. hasattr and getattr only understand AttributeError')
    need(False, f'a new Scale has no grams yet, but reading them gave {got!r}')


@step('asked on the class')
def _():
    try:
        got = Clock.hour
    except Exception as error:
        need(False, f'Clock.hour failed: {type(error).__name__}: {error}. On the class there is no clock, obj is None')
    need(isinstance(got, task.Between), f'Clock.hour gave {got!r}, expected the Between object')


@step('old clocks leave the memory')
def _():
    clock = Clock(1, 1)
    gone = weakref.ref(clock)
    del clock
    gc.collect()
    need(gone() is None, 'the clock was deleted, but something still holds it. Does the descriptor keep a dict of clocks?')


class Tower(Clock):
    weighed = 0

    @task.once
    def weight(self):
        """All parts together."""
        self.weighed += 1
        return sum(self.parts)


@step('once: the method runs one time for each clock')
def _():
    need(isinstance(task.once, type), 'once should stay a class with __get__, as in the file you started with')
    need(task.once is not functools.cached_property and not issubclass(task.once, functools.cached_property),
         'that is the finished one from the library. Build it yourself here')
    a, b = Tower(parts=[1, 2]), Tower(parts=[10])
    need(a.weighed == 0, 'the method ran before anybody asked')
    got = (a.weight, b.weight, a.weight, b.weight)
    need(got == (3, 10, 3, 10), f'the weights are {got}, expected (3, 10, 3, 10)')
    need((a.weighed, b.weighed) == (1, 1), f'after two reads each, the methods ran {a.weighed} and {b.weighed} times. Remember the answer in the clock')


@step('once: a value that is None or 0 is remembered too')
def _():
    runs = []

    class Empty:
        @task.once
        def nothing(self):
            runs.append(1)

    e = Empty()
    need((e.nothing, e.nothing, len(runs)) == (None, None, 1), f'the method returns None, and it ran {len(runs)} times')


@step('once: the second read is a plain read')
def _():
    tower = Tower(parts=[5])
    tower.weight
    need(tower.__dict__.get('weight') == 5, "after the first read, the clock's own __dict__ should hold the answer under the name weight. "
         f'It holds {sorted(tower.__dict__)}')
    need(not hasattr(task.once, '__set__'), 'once has a __set__, so Python asks it on every read and never looks into the clock first')


@step('once: forget and ask again, or ask the class')
def _():
    tower = Tower(parts=[5])
    tower.weight
    tower.parts.append(4)
    del tower.weight
    need(tower.weight == 9, f'after del tower.weight the weight should be counted again and be 9. It is {tower.weight}')
    need(isinstance(Tower.weight, task.once), f'Tower.weight, asked on the class, gave {Tower.weight!r}, expected the once object')


done()

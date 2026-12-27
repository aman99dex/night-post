"""Runs the stages of one task in order and explains the first thing that is wrong.

You do not need to read this file. The same copy lies in every folder of this track.
"""
import contextlib
import linecache
import os
import random
import re
import sys
import textwrap
import threading
import time
import traceback
from functools import lru_cache
from opcode import opmap

SECONDS = 12               # for one stage
_stages, _calls = [], []   # what to check, and the calls made since the last watch()


class Wrong(Exception):
    """Something the player should read."""


def fail(*lines):
    raise Wrong('\n'.join(line for line in lines if line))


# ---- making calls that can be read back ----

def show(value):
    text = getattr(value, '__name__', None) if callable(value) else None
    text = text or repr(value)
    return text if len(text) <= 130 else text[:120] + ' ...'


def _in_task(file):
    return os.path.basename(file) == 'task.py'


def blame(error):
    """KeyError: 'x', and the line of task.py where it happened."""
    where = [f for f in traceback.extract_tb(error.__traceback__) if _in_task(f.filename)]
    text = f'{type(error).__name__}: {error}' if str(error) else type(error).__name__
    return text[:300] + (f'\n    task.py line {where[-1].lineno}: {where[-1].line}' if where else '')


def _text(name, args, options):
    return f"{name}({', '.join([show(a) for a in args] + [f'{k}={show(v)}' for k, v in options.items()])})"


class _Method:
    def __init__(self, name, call):
        self.name, self.call = name, call

    def __call__(self, *args, **options):
        text = _text(self.name, args, options)
        try:
            result = self.call(*args, **options)
        except Wrong:              # something of the check that the player's code called, like dice
            _calls.append(text)
            raise
        except Exception as e:
            _calls.append(text)
            fail(f'{text} raised {blame(e)}')
        _calls.append(text + ('' if result is None else f' gave {show(result)}'))
        return result

    def refuses(self, kind, *args, why='', **options):
        """The call must raise this kind of error."""
        text = _text(self.name, args, options)
        try:
            result = self.call(*args, **options)
        except Wrong:
            _calls.append(text)
            raise
        except kind:
            _calls.append(f'{text} raised {kind.__name__}')
            return
        except Exception as e:
            _calls.append(text)
            fail(f'{text} should raise {kind.__name__}, but it raised {blame(e)}', why)
        _calls.append(text)
        fail(f'{text} gave {show(result)}. It should raise {kind.__name__}.', why)


class Watched:
    """Stands in front of the player's object and remembers every call."""

    def __init__(self, name, thing):
        self.__dict__.update(_name=name, raw=thing)

    def __getattr__(self, attribute):
        name = f'{self._name}.{attribute}'
        try:
            value = getattr(self.raw, attribute)
        except AttributeError as e:
            _calls.append(name)
            if attribute in dir(type(self.raw)):
                fail(f'{name} raised {blame(e)}')
            fail(f'{type(self.raw).__name__} has no `{attribute}` yet.')
        if callable(value):
            return _Method(name, value)
        _calls.append(f'{name} was {show(value)}')
        return value


def need(name):
    """A name from task.py, or a plain line that it is missing."""
    import task
    if not hasattr(task, name):
        fail(f'task.py has no `{name}` yet.')
    return getattr(task, name)


def watch(name, cls, *args, **options):
    """Make an object of the player's class. The log starts again here."""
    _calls.clear()
    thing = _Method(cls, need(cls))(*args, **options)
    _calls[:] = [f'{name} = {_text(cls, args, options)}']
    return Watched(name, thing)


def note(text):
    _calls.append(f'({text})')


def want(got, wanted, why=''):
    """The result of the last call must be exactly this."""
    exact = type(wanted) in (bool, int, type(None))
    if (type(got) is type(wanted) if exact else True) and got == wanted:
        return
    last = _calls.pop() if _calls else 'That'
    for ending in (f' gave {show(got)}', f' was {show(got)}'):
        last = last.removesuffix(ending)
    _calls.append(last)
    fail(f'{last} gave {show(got)}, but {show(wanted)} is right.', why)


class Clock:
    """A clock that only moves when the check moves it."""

    def __init__(self, now=0):
        self.now = now

    def __call__(self):
        return self.now

    def __repr__(self):
        return 'clock'

    __name__ = 'clock'

    def to(self, now):
        self.now = now
        note(f'the clock now says {now}')


def within(seconds, items, what, why=''):
    """Walk through the items, and complain when it takes too long."""
    items, start = list(items), time.thread_time()
    for i, item in enumerate(items):
        yield item
        if time.thread_time() - start > seconds:
            _calls.clear()
            fail(f'Too slow: after {seconds} seconds of work only {i + 1:,} of {len(items):,} {what} were done.', why)


# ---- threads ----

_calm = 0   # from this moment on nobody is slowed down, so a stage ends in time on a busy computer


_code = lru_cache(None)(lambda code: code.co_code)
_WRITES = {opmap[name] for name in ('STORE_ATTR', 'STORE_SUBSCR', 'DELETE_SUBSCR')}


def _shaker():
    dice = random.Random()   # not the number of the thread: Linux uses the same numbers again and again

    def shake(frame, event, _):
        if not _in_task(frame.f_code.co_filename):
            return None
        frame.f_trace_opcodes = True
        # Most of all just before something is written: that is the gap between looking and acting.
        if event == 'opcode' and time.monotonic() < _calm:
            writes = _code(frame.f_code)[frame.f_lasti] in _WRITES
            if dice.random() < (0.5 if writes else 0.01):
                time.sleep(0.0005)
        return shake
    return shake


@contextlib.contextmanager
def shaken():
    """While this is on, threads change places between any two steps of task.py."""
    def first(frame, event, arg):   # every new thread gets its own dice
        shake = _shaker()
        sys.settrace(shake)
        return shake(frame, event, arg)
    threading.settrace(first)
    sys.settrace(_shaker())
    try:
        yield
    finally:
        threading.settrace(None)
        sys.settrace(None)


def together(*jobs):
    """Run the functions at the same moment, each in its own thread. Returns their results."""
    results, trouble, gate = [None] * len(jobs), [], threading.Barrier(len(jobs))

    def work(i, job):
        gate.wait()
        try:
            results[i] = job()
        except Wrong as e:
            trouble.append(str(e))
        except Exception as e:
            trouble.append(f'With {len(jobs)} threads at once, one of them got {blame(e)}')
    _calls.clear()
    with shaken():
        threads = [threading.Thread(target=work, args=pair, daemon=True) for pair in enumerate(jobs)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
    if trouble:
        fail(trouble[0])
    return results


# ---- running the stages ----

def stage(title):
    def keep(check):
        _stages.append((title, check))
        return check
    return keep


def _stuck(before):
    """Where in task.py are the threads that did not end?"""
    lines = []
    for ident, frame in sys._current_frames().items():
        while frame and not _in_task(frame.f_code.co_filename):
            frame = frame.f_back
        if frame and ident not in before:
            line = linecache.getline(frame.f_code.co_filename, frame.f_lineno).strip()
            lines.append(f'    task.py line {frame.f_lineno}, in {frame.f_code.co_name}: {line}')
    return sorted(set(lines))[:5]


def _try(check):
    """None when the stage passes, otherwise the text about what is wrong."""
    global _calm
    problem, _calm = [None], time.monotonic() + SECONDS / 3

    def work():
        try:
            _calls.clear()
            check()
        except Wrong as e:
            problem[0] = str(e)
        except BaseException as e:
            problem[0] = f'The check could not go on: {blame(e)}'
    before = set(sys._current_frames()) | {threading.get_ident()}
    t = threading.Thread(target=work, daemon=True)
    t.start()
    t.join(SECONDS)
    if t.is_alive():
        at = _stuck(before)
        return '\n'.join([f'This stage did not end in {SECONDS} seconds. Is there a loop that never ends, or a thread that waits for something that never comes?',
                          *(['It stands here:'] if at else []), *at])
    if problem[0] and len(_calls) > 1:
        head = 'What came before:' if len(_calls) <= 7 else 'What came before (the last 6 steps):'
        return '\n'.join([problem[0], head, *('    ' + c for c in _calls[-7:-1])])
    return problem[0]


def _requirement(number):
    with open('later.md', encoding='utf-8') as f:
        part = re.search(rf'^## (Stage {number}: .*?)(?=^## |\Z)', f.read(), re.M | re.S)
    return part[1].strip()


def _say(text):
    for line in text.split('\n'):   # the runner cuts very long lines
        after = ' ' * (len(line) - len(line.lstrip(' -')))
        print('\n'.join(textwrap.wrap(line, 150, subsequent_indent=after, break_long_words=False, break_on_hyphens=False)))


def _end(code):
    sys.stdout.flush()
    os._exit(code)   # threads that still hang must not keep the program open


def run():
    threading.excepthook = lambda _: None   # the checks report trouble in threads themselves
    try:
        import task  # noqa: F401
    except SyntaxError as e:
        print(f'Python cannot read task.py, line {e.lineno}: {e.msg}\n    {(e.text or "").strip()}')
        _end(1)
    except BaseException as e:
        print(f'task.py stops while it is loaded. {blame(e)}')
        _end(1)
    for i, (title, check) in enumerate(_stages, 1):
        problem = _try(check)
        if problem is None:
            print(f'Stage {i} of {len(_stages)} passes: {title}.')
            continue
        if i > 1:
            _say(f'\n{_requirement(i)}')
        _say(f'\nNot right yet in stage {i}:\n{problem}')
        _end(1)
    print('Every stage passes. Now read your own code with the list at the end of task.md in your hand.')
    _end(0)

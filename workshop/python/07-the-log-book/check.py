import contextlib
import io
import json
import logging
from dataclasses import dataclass
from datetime import datetime, timedelta

from checker import done, load, need, step

root_before = logging.getLogger().handlers[:]
task = load()


@dataclass
class Letter:
    id: int
    to: str
    text: str
    seal: str = 'moth-and-lamp'


class Text:
    """Notices when somebody makes a string of it."""
    built = 0

    def __str__(self):
        Text.built += 1
        return 'a long text'

    __repr__ = __str__

    def __format__(self, spec):
        return str(self)


class Catch(logging.Handler):
    def __init__(self):
        super().__init__(logging.DEBUG)
        self.records = []

    def emit(self, record):
        self.records.append(record)


def good(letter):
    pass


def bad(letter):
    raise KeyError('Fenn')


def records(carry, level=logging.DEBUG, text='Dear Bram'):
    """What deliver writes, before any setup, and what it returns."""
    logger, catch = logging.getLogger('post.desk'), Catch()
    logger.addHandler(catch)
    logger.setLevel(level)
    printed = io.StringIO()
    try:
        with contextlib.redirect_stdout(printed), contextlib.redirect_stderr(printed):
            back = task.deliver(Letter(17, 'Bram', text), carry)
    finally:
        logger.removeHandler(catch)
        logger.setLevel(logging.NOTSET)
    need(not printed.getvalue().strip() or catch.records, 'deliver used print, or the root logger. '
         f'Nothing reached the logger post.desk. On the screen: {printed.getvalue().strip()!r}')
    need(catch.records, 'deliver wrote nothing to the logger post.desk')
    return catch.records, back


def at(found, level):
    names = [r.levelname for r in found]
    need(names.count(level) == 1, f'expected one {level} record, the levels were {names}')
    return next(r for r in found if r.levelname == level)


@step('a delivered letter is in the log')
def _():
    found, back = records(good)
    record = at(found, 'INFO')
    need(back is True, f'deliver returned {back}, expected True')
    need(getattr(record, 'letter', None) == 17, "the INFO record has no field letter with the number 17. Pass extra={'letter': letter.id}")


@step('a failure is in the log, with its traceback')
def _():
    found, back = records(bad)
    record = at(found, 'ERROR')
    need(back is False, f'deliver returned {back} after a failure, expected False')
    need(record.exc_info and record.exc_info[0] is KeyError, 'the ERROR record has no traceback, so nobody can see where it happened')
    need(getattr(record, 'letter', None) == 17, 'the ERROR record does not say which letter it was')
    need('INFO' not in [r.levelname for r in found], 'the letter failed, and the log also says it was delivered')


@step('DEBUG costs nothing while it is off')
def _():
    found, _ = records(good, text=Text())
    need('a long text' in at(found, 'DEBUG').getMessage(), 'the DEBUG record does not contain the text of the letter')
    Text.built = 0
    records(good, logging.INFO, Text())
    need(Text.built == 0, 'DEBUG is off, but the text of the letter was still turned into a string. '
         'An f-string is built before the logger is asked. Pass the text as an argument')


@step('the seal stays secret')
def _():
    for carry in (good, bad):
        for r in records(carry)[0]:
            need('moth-and-lamp' not in r.getMessage() + str(r.__dict__.get('letter')),
                 f'the {r.levelname} record contains the seal of the letter: {r.getMessage()}')


def lines(stream):
    found = []
    for line in stream.getvalue().splitlines():
        try:
            found.append(json.loads(line))
        except ValueError:
            need(False, f'this line of the log is not JSON: {line}')
        need(isinstance(found[-1], dict), f'this line is not a JSON object: {line}')
    return found


@step('setup writes one JSON object per line')
def _():
    stream = io.StringIO()
    task.setup(stream)
    need(logging.getLogger().handlers == root_before, 'setup changed the root logger, so every library now writes into your log. Use the logger post')
    task.deliver(Letter(17, 'Bram', 'Dear Bram'), good)
    logging.getLogger('post.cellar').warning('water on the floor\nand a "second" line')
    found = lines(stream)
    need(len(found) == 2, f'expected 2 lines, one INFO and one WARNING, but there are {len(found)}: {found}')
    info, water = found
    need({k: info.get(k) for k in ('level', 'logger', 'letter')} == {'level': 'INFO', 'logger': 'post.desk', 'letter': 17}
         and info.get('message'), f'the first line is {info}')
    need({k: water.get(k) for k in ('level', 'logger', 'message')} ==
         {'level': 'WARNING', 'logger': 'post.cellar', 'message': 'water on the floor\nand a "second" line'}, f'the second line is {water}')
    need('letter' not in water and 'error' not in water, f'the second record has no letter and no error, but the line says {water}')
    for line in found:
        try:
            time = datetime.fromisoformat(line.get('time'))
        except (TypeError, ValueError):
            need(False, f'time should be ISO 8601, but it is {line.get("time")!r}')
        need(time.utcoffset() == timedelta(0), f'time should be in UTC and say so, but it is {line["time"]}')
        need(abs(time.timestamp() - datetime.now().timestamp()) < 60, f'time is {line["time"]}, which is not now')


@step('a traceback stays on its line')
def _():
    stream = io.StringIO()
    task.setup(stream)
    task.deliver(Letter(18, 'Fenn', 'Dear Isolde'), bad)
    found = lines(stream)
    need(len(found) == 1, f'expected one ERROR line, but there are {len(found)}')
    need('KeyError' in str(found[0].get('error')) and 'check.py' in str(found[0].get('error')),
         f'error should hold the traceback. The line is {found[0]}')
    need('moth-and-lamp' not in stream.getvalue(), 'the seal is in the log')


@step('a second setup replaces the first')
def _():
    first, second = io.StringIO(), io.StringIO()
    task.setup(first)
    task.setup(second)
    task.deliver(Letter(19, 'Pim', 'Dear Pim'), good)
    need(len(lines(second)) == 1 and not first.getvalue(),
         f'setup was called twice, then one letter was delivered. The first stream got {len(lines(first))} lines, the second {len(lines(second))}')


done()

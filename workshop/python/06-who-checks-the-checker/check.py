import io
import sys
import types
import unittest

from checker import done, load, need, step

with open('postage.py', encoding='utf-8') as f:
    SOURCE = f.read()

# (what kind of mistake, the text of postage.py that changes, the new text)
BROKEN = [
    ('a price that belongs to another class', '(500, 150)', '(500, 80)'),
    ('a wrong price exactly at the limit of a class', 'grams <= limit', 'grams < limit'),
    ('a heavy letter that should be refused', "    raise ValueError('too heavy for a crow')", "    if grams <= 9000:\n        return 300 + 200 * bool(express)\n    raise ValueError('too heavy')"),
    ('a letter that weighs nothing', 'grams <= 0', 'grams < 0'),
    ('a wrong price for express', '200 if express', '100 if express'),
    ('the number of flights in long fog', 'FLIGHTS = 3', 'FLIGHTS = 4'),
    ('what the caller hears after the last flight', '                raise\n', '                return flight\n'),
    ('an error that is not Fog', 'except Fog', 'except Exception'),
]

REWRITTEN = '''
class Fog(Exception):
    pass

def cost(grams, express=False):
    if not 0 < grams <= 2000:
        raise ValueError('no')
    pence = 80 if grams <= 100 else 150 if grams <= 500 else 300
    return pence + 200 * bool(express)

def send(letter, crow, _flight=1):
    try:
        crow.fly(letter)
    except Fog:
        if _flight >= 3:
            raise
        return send(letter, crow, _flight + 1)
    return _flight
'''


def office(source):
    module = types.ModuleType('postage')
    module.__file__ = 'postage.py'
    exec(compile(source, 'postage.py', 'exec'), module.__dict__)
    return module


def run(source):
    """Run the tests of the player against one office: (number of tests, [(test, last line of its error)])."""
    sys.modules['postage'] = office(source)
    sys.modules.pop('task', None)
    import task
    result = unittest.TestResult()
    out, sys.stdout = sys.stdout, io.StringIO()
    try:
        unittest.defaultTestLoader.loadTestsFromModule(task).run(result)
    finally:
        sys.stdout = out
    bad = [(str(test).split()[0], text.strip().splitlines()[-1]) for test, text in result.failures + result.errors]
    return result.testsRun, bad


sys.modules['postage'] = office(SOURCE)
load()


@step('the tests pass for the correct office')
def _():
    count, bad = run(SOURCE)
    need(count, 'no tests found. A test is a method whose name starts with test, in a class made from unittest.TestCase')
    need(not bad, 'postage.py is correct, but these tests fail:\n' + '\n'.join(f'{name}: {why}' for name, why in bad))


@step('the tests still pass when only the inside of the office changes')
def _():
    _, bad = run(REWRITTEN)
    need(not bad, 'somebody rewrote postage.py. It gives the same answers, but these tests fail:\n'
         + '\n'.join(f'{name}: {why}' for name, why in bad) + '\nTest what the functions do, not how they are built')


@step('the tests notice all eight broken offices')
def _():
    missed = []
    for kind, old, new in BROKEN:
        need(old in SOURCE, 'postage.py was changed. Get the original back, this exercise is about task.py')
        if not run(SOURCE.replace(old, new, 1))[1]:
            missed.append(kind)
    need(not missed, f'{len(BROKEN) - len(missed)} of {len(BROKEN)} broken offices were noticed. These slipped through:\n'
         + '\n'.join(f'- {kind}' for kind in missed))


done()

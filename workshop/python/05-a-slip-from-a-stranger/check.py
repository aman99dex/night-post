import json
import os
from decimal import Decimal

from checker import done, explain, load, need, step

task = load()
GOOD = {'to': 'Agnes', 'grams': 120, 'price': '2.50'}


def show(text):
    return text if len(text) < 90 else f'{text[:60]}... ({len(text)} characters)'


def refuse(text, word=''):
    try:
        got = task.read_slip(text)
    except task.BadSlip as error:
        need(word in str(error), f'the slip {show(text)} was refused, but the message {str(error)!r} does not name {word}')
        return
    except Exception as error:
        need(False, f'the slip {show(text)} should raise BadSlip, but this came out:\n{explain(error)}')
    need(False, f'this slip should be refused: {show(text)}\nread_slip returned {show(repr(got))}')


def slip(**change):
    return json.dumps({k: v for k, v in (GOOD | change).items() if v is not None})


@step('a good slip is read')
def _():
    got = task.read_slip('{"to": " Agnes ", "grams": 120, "price": "2.50"}')
    want = {'to': 'Agnes', 'grams': 120, 'price': Decimal('2.50')}
    need(got == want and isinstance(got['price'], Decimal), f'read_slip gave {got}, expected {want}')
    for change in ({'to': 'Zoë ' + 'x' * 56}, {'grams': 1}, {'grams': 30000}, {'price': '0.00'}, {'price': '9999.99'}):
        task.read_slip(slip(**change))


@step('a program on a slip is not run')
def _():
    evil = '''{"to": open("stolen.txt", "w").name, "grams": 1, "price": "1.00"}'''
    try:
        task.read_slip(evil)
    except Exception:
        pass
    need(not os.path.exists('stolen.txt'), f'the slip was: {evil}\nread_slip ran it, and now there is a file stolen.txt on your disk')
    refuse(evil)


@step('only JSON, and only an object')
def _():
    for text in ('', 'hello', "{'to': 'Agnes', 'grams': 120, 'price': '2.50'}", '[1, 2]', '"Agnes"', 'null', '7', slip() + slip()):
        refuse(text)


@step('missing and unknown fields')
def _():
    for name in GOOD:
        refuse(slip(**{name: None}), name)
    refuse(slip(discount=100), 'discount')


@step('the field to')
def _():
    for to in ('', '   ', 'x' * 61, 7, ['Agnes'], {'name': 'Agnes'}):
        refuse(slip(to=to), 'to')
    refuse('{"to": null, "grams": 120, "price": "2.50"}', 'to')


@step('the field grams')
def _():
    for grams in (0, -3, 30001, 1.5, 120.0, '120', True, [120], float('nan'), float('inf')):
        refuse(slip(grams=grams), 'grams')


@step('the field price')
def _():
    for price in (2.5, 2, '2.5', '2,50', '-1.00', '1e3', 'NaN', '.50', '12345.00', ' 2.50', '2.50\n', '٢.٥٠', True, ['2.50']):
        refuse(slip(price=price), 'price')


@step('a field that is written twice')
def _():
    refuse('{"to": "Agnes", "grams": 120, "grams": 30000, "price": "2.50"}', 'grams')


@step('slips made to break the reader')
def _():
    refuse(' ' * 5000 + slip())
    refuse('[' * 200_000)
    refuse('{"to":' * 200_000)
    refuse('{"to": "Agnes", "grams": ' + '9' * 1500 + ', "price": "2.50"}', 'grams')


done()

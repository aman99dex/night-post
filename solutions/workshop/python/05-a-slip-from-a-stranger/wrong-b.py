import json
import re
from decimal import Decimal

FIELDS = {'to', 'grams', 'price'}


class BadSlip(ValueError):
    pass


def no_twins(pairs):
    slip = {}
    for name, value in pairs:
        if name in slip:
            raise BadSlip(f'{name} is written twice')
        slip[name] = value
    return slip


def read_slip(text):
    if len(text) > 2000:
        raise BadSlip('the slip is longer than 2000 characters')
    try:
        slip = json.loads(text, object_pairs_hook=no_twins)
    except (json.JSONDecodeError, RecursionError) as error:
        raise BadSlip(f'this is not JSON: {error}') from error
    if not isinstance(slip, dict):
        raise BadSlip('the slip must be one JSON object')
    if slip.keys() != FIELDS:
        raise BadSlip(f'missing fields: {sorted(FIELDS - slip.keys())}, unknown fields: {sorted(slip.keys() - FIELDS)}')

    to, grams, price = slip['to'], slip['grams'], slip['price']
    if not isinstance(to, str) or not 1 <= len(to.strip()) <= 60:
        raise BadSlip('to must be a text of 1 to 60 characters')
    if not isinstance(grams, int) or not 1 <= grams <= 30000:  # not isinstance: True is an int too
        raise BadSlip('grams must be a whole number from 1 to 30000')
    if not isinstance(price, str) or not re.fullmatch(r'[0-9]{1,4}\.[0-9]{2}', price):
        raise BadSlip('price must be a text such as "2.50"')
    return {'to': to.strip(), 'grams': grams, 'price': Decimal(price)}

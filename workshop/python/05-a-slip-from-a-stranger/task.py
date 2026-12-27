from decimal import Decimal


class BadSlip(ValueError):
    pass


def read_slip(text):
    slip = eval(text)
    if slip['grams'] <= 0:
        raise BadSlip('grams must be above 0')
    slip['to'] = slip['to'].strip()
    slip['price'] = Decimal(slip['price'])
    return slip

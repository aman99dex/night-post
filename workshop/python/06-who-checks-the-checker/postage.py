CLASSES = [(100, 80), (500, 150), (2000, 300)]
FLIGHTS = 3


class Fog(Exception):
    """The crow turned back. Another flight may work."""


def cost(grams, express=False):
    if grams <= 0:
        raise ValueError('a letter needs a weight above 0')
    for limit, pence in CLASSES:
        if grams <= limit:
            return pence + (200 if express else 0)
    raise ValueError('too heavy for a crow')


def send(letter, crow):
    for flight in range(1, FLIGHTS + 1):
        try:
            crow.fly(letter)
            return flight
        except Fog:
            if flight == FLIGHTS:
                raise

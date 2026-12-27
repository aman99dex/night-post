"""What a letter costs. All prices are in pence."""

STAMP = 20
STEP = 15


<<<<<<< HEAD
def price(grams, town):
    """The price of one letter: a stamp, and a step more for each 100 grams that begin after the first 100."""
||||||| 8d0f4b1
def price(grams, town):
    """The price of one letter."""
=======
def price(grams, fast=False):
    """The price of one letter. A fast letter costs double."""
>>>>>>> fast-letters
    total = STAMP
    if grams > 100:
<<<<<<< HEAD
        total += STEP * -((100 - grams) // 100)
||||||| 8d0f4b1
        total += 15
=======
        total += 15
    if fast:
        total *= 2
>>>>>>> fast-letters
    return total


def label(name, grams, town, fast=False):
    """The text on the envelope."""
    note = ' FAST' if fast else ''
    return f'{name}, {town}: {price(grams, fast)}p{note}'


def day_total(letters):
    """What all letters of a day cost. A letter is (name, grams, town)."""
    return sum(price(grams) for name, grams, town in letters)


def names(letters):
    """Who gets a letter today, in the order of the alphabet."""
    return sorted(name for name, grams, town in letters)


def dear(letters, limit):
    """The names on the letters that cost more than the limit."""
    return [name for name, grams, town in letters if price(grams, town) > limit]

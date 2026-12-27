"""What a letter costs. All prices are in pence."""

STAMP = 20
STEP = 15


def price(grams, town):
    """The price of one letter: a stamp, and a step more for each 100 grams that begin after the first 100."""
    total = STAMP
    if grams > 100:
        total += STEP * -((100 - grams) // 100)
    return total


def label(name, grams, town):
    """The text on the envelope."""
    return f'{name}, {town}: {price(grams, town)}p'


def day_total(letters):
    """What all letters of a day cost. A letter is (name, grams, town)."""
    return sum(price(grams, town) for name, grams, town in letters)


def names(letters):
    """Who gets a letter today, in the order of the alphabet."""
    return sorted(name for name, grams, town in letters)


def dear(letters, limit):
    """The names on the letters that cost more than the limit."""
    return [name for name, grams, town in letters if price(grams, town) > limit]

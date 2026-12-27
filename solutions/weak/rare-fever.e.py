# The right cost, but it reads the whole book again for each possible line.
lines = {}

def cost(line, trip, harm):
    total = 0
    for heat, was_sick in BOOK:
        if heat >= line:
            total += trip
        elif was_sick:
            total += harm
    return total

while is_open():
    wait()
    letter = take()
    price = (letter.trip, letter.harm)
    if price not in lines:
        lines[price] = min(range(101), key=lambda line: cost(line, letter.trip, letter.harm))
    if letter.heat >= lines[price]:
        visit(letter)
    else:
        leave(letter)

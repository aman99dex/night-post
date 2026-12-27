# Count the book once: how many healthy and sick people at each heat.
healthy = [0] * 100
sick = [0] * 100
for heat, was_sick in BOOK:
    if was_sick:
        sick[heat] += 1
    else:
        healthy[heat] += 1

lines = {}

def find_line(trip, harm):
    # Start with a nurse for everyone, then raise the line one step at a time.
    cost = trip * (sum(healthy) + sum(sick))
    best, line = cost, 0
    for heat in range(100):
        cost += harm * sick[heat] - trip * (healthy[heat] + sick[heat])
        if cost < best:
            best, line = cost, heat + 1
    return line

while is_open():
    wait()
    letter = take()
    price = (letter.trip, letter.harm)
    if price not in lines:
        lines[price] = find_line(letter.trip, letter.harm)
    if letter.heat >= lines[price]:
        visit(letter)
    else:
        leave(letter)

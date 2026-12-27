# The line that balances "found" and "wasted" (F1), without asking for prices.
healthy = [0] * 100
sick = [0] * 100
for heat, was_sick in BOOK:
    if was_sick:
        sick[heat] += 1
    else:
        healthy[heat] += 1
best, line = -1, 0
for heat in range(100):
    found = sum(sick[heat:])
    sent = found + sum(healthy[heat:])
    if sent and 2 * found / (sent + sum(sick)) > best:
        best, line = 2 * found / (sent + sum(sick)), heat
while is_open():
    wait()
    letter = take()
    if letter.heat >= line:
        visit(letter)
    else:
        leave(letter)

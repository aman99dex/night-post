# Spread out: the numbers are dealt over all lines like cards.
arrange({name: i % LINES for i, name in enumerate(NAMES)})
while is_open():
    work(5000)

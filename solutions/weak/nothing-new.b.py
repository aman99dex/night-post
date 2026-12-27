# A pile of slips, but nobody thinks of the quiet hours.
paper = make(6)
free = make(HELD)
while is_open():
    m = next_message()
    if m.kind == 'order':
        send(free.pop(), m, round(float(read_price(m, paper)) * 100))
    else:
        free.append(m.slip)

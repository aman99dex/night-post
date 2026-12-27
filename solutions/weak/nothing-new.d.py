# One slip is enough, it is never far away.
paper = make(6)
slip = make(1)[0]
while is_open():
    m = next_message(5000)
    if m is None:
        practise(slip)
    elif m.kind == 'order':
        send(slip, m, round(float(read_price(m, paper)) * 100))

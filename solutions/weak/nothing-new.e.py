# The slips that come back are used again. When there is none, ask for a new one.
paper = make(6)
free = []
while is_open():
    m = next_message(5000)
    if m is None:
        practise(paper[0])
    elif m.kind == 'order':
        slip = free.pop() if free else make(1)[0]
        send(slip, m, round(float(read_price(m, paper)) * 100))
    else:
        free.append(m.slip)

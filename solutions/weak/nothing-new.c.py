# Everything is right except the last cent.
paper = make(6)
free = make(HELD)
while is_open():
    m = next_message(5000)
    if m is None:
        practise(paper[0])
    elif m.kind == 'order':
        send(free.pop(), m, int(float(read_price(m, paper)) * 100))
    else:
        free.append(m.slip)

# A ring of slips: the oldest one is used first.
from collections import deque
paper = make(6)
free = deque(make(HELD))
while is_open():
    m = next_message(5000)
    if m is None:
        practise(paper[0])
    elif m.kind == 'order':
        send(free.popleft(), m, round(float(read_price(m, paper)) * 100))
    else:
        free.append(m.slip)

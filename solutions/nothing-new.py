# Everything is made before the wire opens. Nothing is made after it.
paper = make(6)                 # scratch paper: free again after every order
free = make(HELD)               # a pile of slips: the last one back is the first one used

def cents(price):
    whole, part = price.split('.')
    return int(whole) * 100 + int(part)

for slip in free:
    practise(slip)

while is_open():
    m = next_message(5000)
    if m is None:
        practise(paper[0])      # keep the way out warm
    elif m.kind == 'order':
        price = read_price(m, paper)
        send(free.pop(), m, cents(price))
    else:
        free.append(m.slip)

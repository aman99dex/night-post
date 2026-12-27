# Says sorry to everybody. Then nothing can be left half done.
while is_open():
    l = next_letter()
    if l.says == 'order':
        post(l.order, 'tell', 'sorry')
    finish(l)

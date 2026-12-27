# Knows + and - as weak marks and everything else as strong ones, as in school.
def read(pieces, start=0):
    tree, i = strong(pieces, start)
    while i < len(pieces) and pieces[i] in ('+', '-'):
        right, end = strong(pieces, i + 1)
        tree = (pieces[i], tree, right)
        i = end
    return tree, i

def strong(pieces, i):
    tree, i = one(pieces, i)
    while i < len(pieces) and pieces[i] not in ('+', '-', ')'):
        right, end = one(pieces, i + 1)
        tree = (pieces[i], tree, right)
        i = end
    return tree, i

def one(pieces, i):
    if i >= len(pieces):
        return 'nothing', i
    if pieces[i] == '(':
        tree, i = read(pieces, i + 1)
        return tree, i + 1
    if pieces[i] in ('-', 'not', '!') and i + 1 < len(pieces):
        tree, end = one(pieces, i + 1)
        return (pieces[i], tree), end
    return pieces[i], i + 1

while is_open():
    wait()
    order = take()
    hand_in(order, read(order.pieces)[0])

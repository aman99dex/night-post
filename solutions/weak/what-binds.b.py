# Finds the mark that is joined last, cuts the order there, and does the same with both halves.
class Wrong(Exception):
    pass

def read(pieces, binds, front, start=0):
    if not pieces:
        raise Wrong(start)
    if len(pieces) == 1:
        if pieces[0] in binds or pieces[0] in front or pieces[0] in '()':
            raise Wrong(start)
        return pieces[0]
    deep = 0
    best = None
    need = True
    for i, piece in enumerate(pieces):
        if piece == '(':
            if not need:
                raise Wrong(start + i)
            deep += 1
        elif piece == ')':
            if need or deep == 0:
                raise Wrong(start + i)
            deep -= 1
        elif need and piece in front:
            if deep == 0 and (best is None or front[piece] < best[0]):
                best = (front[piece], i, 'front')
        elif need:
            if piece in binds:
                raise Wrong(start + i)
            need = False
        elif piece in binds:
            number, side = binds[piece]
            if deep == 0 and (best is None or number < best[0] or (number == best[0] and side == 'left')):
                best = (number, i, 'between')
            need = True
        else:
            raise Wrong(start + i)
    if deep or need:
        raise Wrong(start + len(pieces))
    if best is None:
        return read(pieces[1:-1], binds, front, start + 1)
    number, i, sort = best
    right = read(pieces[i + 1:], binds, front, start + i + 1)
    if sort == 'front':
        return (pieces[i], right)
    return (pieces[i], read(pieces[:i], binds, front, start), right)

while is_open():
    wait()
    order = take()
    try:
        hand_in(order, read(order.pieces, order.binds, order.front))
    except Wrong as wrong:
        refuse(order, wrong.args[0])

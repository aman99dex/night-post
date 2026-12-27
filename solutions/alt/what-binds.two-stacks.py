# Two piles: things that are done, and marks that still wait for their right side.
def read(order):
    binds, front = order.binds, order.front
    things = []
    marks = []                  # ('(',) or (mark, number, sort)

    def join():
        mark, number, sort = marks.pop()
        right = things.pop()
        if sort == 'front':
            things.append((mark, right))
        else:
            things.append((mark, things.pop(), right))

    need_thing = True
    for place, piece in enumerate(order.pieces):
        if need_thing:
            if piece == '(':
                marks.append(('(', -1, 'open'))
            elif piece in front:
                marks.append((piece, front[piece], 'front'))
            elif piece in binds or piece == ')':
                return None, place
            else:
                things.append(piece)
                need_thing = False
        elif piece == ')':
            while marks and marks[-1][0] != '(':
                join()
            if not marks:
                return None, place
            marks.pop()
        elif piece in binds:
            number, side = binds[piece]
            while marks and (marks[-1][1] > number or (marks[-1][1] == number and side == 'left')):
                join()
            marks.append((piece, number, 'between'))
            need_thing = True
        else:
            return None, place
    if need_thing or any(mark[0] == '(' for mark in marks):
        return None, len(order.pieces)
    while marks:
        join()
    return things[0], None

while is_open():
    wait()
    order = take()
    tree, place = read(order)
    if place is None:
        hand_in(order, tree)
    else:
        refuse(order, place)

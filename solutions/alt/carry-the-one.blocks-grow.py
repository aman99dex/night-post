# Blocks that grow: 2, 3, 4, ... Each block is ready just when the carry reaches it.
def chain(a, b, first):
    out, c = [], first
    for x, y in zip(a, b):
        h = odd(x, y)
        if c == 'no':
            out.append(h)
            c = both(x, y)
        elif c == 'yes':
            out.append(flip(h))
            c = either(x, y)
        else:
            out.append(odd(h, c))
            c = either(both(x, y), both(h, c))
    return out, c

def build(board):
    a, b = board.a, [odd(x, board.less) for x in board.b]
    answer, carry = chain(a[:2], b[:2], board.less)
    at, size = 2, 2
    while at < board.wide:
        x, y = a[at:at + size], b[at:at + size]
        s0, c0 = chain(x, y, 'no')
        s1, c1 = chain(x, y, 'yes')
        no = flip(carry)
        answer += [either(both(carry, p), both(no, q)) for p, q in zip(s1, s0)]
        carry = either(c0, both(carry, c1))
        at += size
        size += 1
    return answer

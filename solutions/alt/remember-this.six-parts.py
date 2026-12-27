# The classic edge-triggered flip-flop of six parts. One of them needs three inputs.
def part3(a, b, c):
    return part(both(a, b), c)

def flop(d, beat):
    s, r, q, nq, top = wire(), wire(), wire(), wire(), wire()
    low = part(r, d)
    solder(top, part(low, s))
    solder(s, part(top, beat))
    solder(r, part3(s, beat, low))
    solder(q, part(s, nq))
    solder(nq, part(q, r))
    return q

def build(board):
    out = []
    for d in board.data:
        q = wire()
        solder(q, flop(either(both(d, board.save), both(q, flip(board.save))), board.beat))
        out.append(q)
    return out, max(12, board.back + 17)

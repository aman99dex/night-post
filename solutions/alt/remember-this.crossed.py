# The textbook way with two crossed parts in each box.
def latch(d, door):
    q, back = wire(), wire()
    s = part(d, door)
    solder(q, part(s, back))
    solder(back, part(part(s, door), q))
    return q

def build(board):
    out = []
    shut = flip(board.save)
    for d in board.data:
        q = wire()
        pick = part(part(d, board.save), part(q, shut))
        solder(q, latch(latch(pick, board.rest), board.beat))
        out.append(q)
    return out, board.back + 16

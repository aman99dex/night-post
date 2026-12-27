# mux in front of a master-slave flip-flop
def box(new, door, shut):
    kept = wire()
    solder(kept, either(both(new, door), both(kept, shut)))
    return kept
def build(board):
    out = []
    hold = flip(board.save)
    for d in board.data:
        q = wire()
        m = either(both(d, board.save), both(q, hold))
        first = box(m, board.rest, board.beat)
        solder(q, box(first, board.beat, board.rest))
        out.append(q)
    p = 2 + board.back + 3 + 2 + 2
    return out, p + p % 2

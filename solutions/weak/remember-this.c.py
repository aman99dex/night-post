# A good board, but it only waits for the machine and forgets its own parts.
def box(new, door, shut):
    kept = wire()
    solder(kept, either(both(new, door), both(kept, shut)))
    return kept

def build(board):
    shown = []
    for bit in board.data:
        mine = wire()
        new = either(both(bit, board.save), both(mine, flip(board.save)))
        solder(mine, box(box(new, board.rest, board.beat), board.beat, board.rest))
        shown.append(mine)
    return shown, board.back + 2

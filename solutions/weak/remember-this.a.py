# Two boxes, but save simply holds the beat back.
def box(new, door, shut):
    kept = wire()
    solder(kept, either(both(new, door), both(kept, shut)))
    return kept

def build(board):
    door = both(board.beat, board.save)
    shut = either(board.rest, flip(board.save))
    return [box(box(bit, shut, door), door, shut) for bit in board.data], board.back + 12

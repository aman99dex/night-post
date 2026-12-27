def box(new, door, shut):
    """Takes the new bit while the door is open, else keeps its own."""
    kept = wire()
    solder(kept, either(both(new, door), both(kept, shut)))
    return kept


def keeper(new, board):
    """Two boxes, and never both doors open. So nothing can run through."""
    first = box(new, board.rest, board.beat)
    return box(first, board.beat, board.rest)


def build(board):
    no_save = flip(board.save)
    shown = []
    for bit in board.data:
        mine = wire()
        # when save says no, the board is given its own bit again
        new = either(both(bit, board.save), both(mine, no_save))
        solder(mine, keeper(new, board))
        shown.append(mine)
    # 2 steps until I show the number, board.back until the answer is here,
    # 3 through the choice, 2 into the first box, and a little air
    return shown, board.back + 10

# One box with a short look: save is respected, but the door is open half of the beat.
def build(board):
    shown = []
    for bit in board.data:
        mine = wire()
        new = either(both(bit, board.save), both(mine, flip(board.save)))
        solder(mine, either(both(new, board.beat), both(mine, board.rest)))
        shown.append(mine)
    return shown, board.back + 10

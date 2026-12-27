# Look-ahead by halves: a block first tells what it makes and lets through, then hears its carry.
class Block:
    def __init__(self, a, b):
        self.kids = None
        if len(a) == 1:
            self.half = odd(a[0], b[0])
            self.makes, self.lets = both(a[0], b[0]), self.half
        else:
            m = (len(a) + 1) // 2
            low, high = self.kids = Block(a[:m], b[:m]), Block(a[m:], b[m:])
            self.makes = either(high.makes, both(high.lets, low.makes))
            self.lets = both(high.lets, low.lets)

    def tell(self, carry):
        if not self.kids:
            return [odd(self.half, carry)]
        low, high = self.kids
        return low.tell(carry) + high.tell(either(low.makes, both(low.lets, carry)))

def build(board):
    return Block(board.a, [odd(x, board.less) for x in board.b]).tell(board.less)

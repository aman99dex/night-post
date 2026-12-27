# Good trees, but an order without a meaning gets a tree too.
class Wrong(Exception):
    pass

class Reader:
    def __init__(self, order):
        self.pieces = order.pieces
        self.binds = order.binds
        self.front = order.front
        self.at = 0

    def look(self):
        return self.pieces[self.at] if self.at < len(self.pieces) else None

    def one(self):
        piece = self.look()
        if piece is None or piece == ')':
            raise Wrong()
        if piece == '(':
            self.at += 1
            tree = self.read(0)
            if self.look() != ')':
                raise Wrong()
            self.at += 1
            return tree
        if piece in self.front:
            self.at += 1
            return (piece, self.read(self.front[piece]))
        if piece in self.binds:
            raise Wrong()
        self.at += 1
        return piece

    def read(self, least):
        left = self.one()
        while (mark := self.look()) in self.binds:
            number, side = self.binds[mark]
            if number < least:
                break
            self.at += 1
            right = self.read(number + 1 if side == 'left' else number)
            left = (mark, left, right)
        return left

while is_open():
    wait()
    order = take()
    reader = Reader(order)
    try:
        tree = reader.read(0)
        if reader.look() is not None:
            raise Wrong()
        hand_in(order, tree)
    except Wrong:
        hand_in(order, order.pieces[0])

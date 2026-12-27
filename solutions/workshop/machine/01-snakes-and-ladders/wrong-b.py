# A third six puts back only the piece of the player. The pieces that were bumped in this turn stay on 0.
class Game:
    def __init__(self, size, jumps, players, dice, *, six_again=False, bump=False):
        if not players or len(set(players)) != len(players):
            raise ValueError('the game needs players, and every name only once')
        self.size, self.jumps, self.players = size, dict(jumps), list(players)
        self.dice, self.six_again, self.bump = dice, six_again, bump
        self._check_board()
        self._squares = dict.fromkeys(players, 0)
        self._next = 0  # index of the player whose turn it is

    def _check_board(self):
        for start, end in self.jumps.items():
            if not (1 <= start < self.size and 1 <= end <= self.size):
                raise ValueError(f'the jump {start} to {end} leaves the board')
        for start in self.jumps:
            seen, square = set(), start
            while square in self.jumps:
                if square in seen:
                    raise ValueError(f'the jumps from {start} go round for ever')
                seen.add(square)
                square = self.jumps[square]

    @property
    def winner(self):
        return next((name for name, square in self._squares.items() if square == self.size), None)

    def where(self, name):
        return self._squares[name]

    def _target(self, square, throw):
        """Where a throw from this square ends. Changes nothing."""
        if square + throw > self.size:
            return square
        square += throw
        while square in self.jumps:
            square = self.jumps[square]
        return square

    def _move(self, name, throw):
        old = self._squares[name]
        new = self._target(old, throw)
        if self.bump and new != old:
            for other, square in self._squares.items():
                if square == new:
                    self._squares[other] = 0
        self._squares[name] = new

    def turn(self):
        if self.winner is not None:
            raise RuntimeError(f'the game is over, {self.winner} has won')
        name = self.players[self._next]
        self._next = (self._next + 1) % len(self.players)
        before, sixes = dict(self._squares), 0
        while True:
            throw = self.dice()
            sixes += throw == 6
            if self.six_again and sixes == 3:
                self._squares[name] = before[name]
                break
            self._move(name, throw)
            if not (self.six_again and throw == 6) or self.winner is not None:
                break
        return name, self._squares[name]

    def save(self):
        return {
            'size': self.size,
            'jumps': [list(jump) for jump in self.jumps.items()],  # pairs, because JSON turns number keys into texts
            'players': list(self.players),
            'six_again': self.six_again,
            'bump': self.bump,
            'squares': dict(self._squares),
            'next': self._next,
        }

    @classmethod
    def load(cls, data, dice):
        game = cls(data['size'], dict(data['jumps']), data['players'], dice,
                   six_again=data['six_again'], bump=data['bump'])
        game._squares = dict(data['squares'])
        game._next = data['next']
        return game

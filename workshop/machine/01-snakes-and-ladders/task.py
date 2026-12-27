class Game:
    def __init__(self, size, jumps, players, dice):
        self.size = size
        self.jumps = jumps
        self.players = players
        self.dice = dice
        self.squares = {name: 0 for name in players}
        self.turns = 0
        self.winner = None

    def turn(self):
        name = self.players[self.turns % len(self.players)]
        self.turns += 1
        self.squares[name] += self.dice()
        if self.squares[name] in self.jumps:
            self.squares[name] = self.jumps[self.squares[name]]
        if self.squares[name] >= self.size:
            self.winner = name
        return name, self.squares[name]

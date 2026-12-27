# Keeps the time in hours. 1 / 60 is not exact, so some equal times are a hair apart and get different hashes.
class Span:
    def __init__(self, h, m): self.t = h + m / 60
    def __eq__(self, o): return isinstance(o, Span) and self.t == o.t
    def __hash__(self): return hash(self.t)
    def __lt__(self, o): return self.t < o.t
    def plus(self, m): return Span(self.t, m)
class Walk:
    def __init__(self, doors): self.doors = doors
    def __iter__(self): yield from self.doors

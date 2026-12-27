class Boost:
    def __init__(self, rate=0.1, rounds=60, depth=2):
        self.rate, self.rounds, self.depth = rate, rounds, depth
    def fit(self, X, y):
        self.base = sum(y) / len(y)
        self.trees = []
        pred = [self.base] * len(y)
        for _ in range(self.rounds):
            t = train([(x, a - p) for x, a, p in zip(X, y, pred)], self.depth)
            self.trees.append(t)
            pred = [p + self.rate * t.says(x) for x, p in zip(X, pred)]
        return self
    def predict(self, x):
        return self.base + self.rate * sum(t.says(x) for t in self.trees)

while is_open():
    wait()
    letter = take()
    m = Boost().fit([x for x, y in letter.notes], [y for x, y in letter.notes])
    answer(letter, [m.predict(x) for x in letter.jobs])

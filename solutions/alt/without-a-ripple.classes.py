class Seller:
    """Averages the last minutes for the pace. Fish gets a shorter day, found by trying lengths."""
    def __init__(self):
        self.trades = []

    def pace(self, number):
        recent = self.trades
        return sum(recent) / sum(USUAL[:number]) if number >= 5 else 1

    def crates(self, m):
        if m.last_trade is not None:
            self.trades.append(m.last_trade)
        pace = self.pace(m.number)
        now = m.last_trade or USUAL[0]
        def cost(minutes):
            trade = now + pace * sum(USUAL[m.number + 1:m.number + minutes])
            return PUSH * m.left / trade + m.falls * minutes / 2, trade
        _, trade = min(cost(k) for k in range(1, DAY - m.number + 1))
        return min(m.left, int(m.left * now / trade) + 1)

seller = None
while is_open():
    m = next_minute()
    if m.number == 0:
        seller = Seller()
    n = seller.crates(m)
    if n:
        sell(n)

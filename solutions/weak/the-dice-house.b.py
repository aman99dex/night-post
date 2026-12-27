# Skips the shops that are not in the book any more.
import math

def earned(system, trade):
    # Decided in the evening, so the first move that counts is the one of the next day.
    day = trade.day + 1
    move = system.book(trade.shop, day)
    if move is None:
        return None
    return trade.side * move - FEE

def by_day(system):
    # Trades of one day fall and rise together, so one day is one piece of proof.
    first = 0 if system.tried is not None else system.chosen
    days = {}
    for trade in system.trades:
        if trade.day >= first:
            total, count = days.get(trade.day, (0, 0))
            coins = earned(system, trade)
            if coins is not None:
                days[trade.day] = (total + coins, count + 1)
    return [total / count for total, count in days.values()]

def score(days):
    n = len(days)
    usual = sum(days) / n
    spread = math.sqrt(sum((x - usual) ** 2 for x in days) / (n - 1))
    return usual / (spread / math.sqrt(n))

def trust(system):
    # The best of many lucky ones scores about this much.
    luck = math.sqrt(2 * math.log(system.tried)) if system.tried else 0
    return score(by_day(system)) > max(2.2, luck + 0.5)

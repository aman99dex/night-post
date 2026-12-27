# Shares in proportion to the fit. A bad fit gets nothing.
from operator import mul

while is_open():
    wait()
    telegram = take()
    before = telegram.words[:telegram.at]
    asks = telegram.words[telegram.at].asks
    fits = [max(0, sum(map(mul, asks, word.offers))) for word in before]
    total = sum(fits)
    shares = [f / total for f in fits]
    meaning = [sum(s * word.means[i] for s, word in zip(shares, before)) for i in range(8)]
    answer(telegram, shares, meaning)

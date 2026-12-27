# The two best fits get half each.
from operator import mul

while is_open():
    wait()
    telegram = take()
    before = telegram.words[:telegram.at]
    asks = telegram.words[telegram.at].asks
    fits = [sum(map(mul, asks, word.offers)) for word in before]
    best = [f > max(fits) / 2 for f in fits]
    shares = [b / sum(best) for b in best]
    meaning = [sum(s * word.means[i] for s, word in zip(shares, before)) for i in range(8)]
    answer(telegram, shares, meaning)

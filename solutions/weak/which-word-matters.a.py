# The word that fits best takes everything.
from operator import mul

while is_open():
    wait()
    telegram = take()
    before = telegram.words[:telegram.at]
    asks = telegram.words[telegram.at].asks
    fits = [sum(map(mul, asks, word.offers)) for word in before]
    best = fits.index(max(fits))
    shares = [0] * len(before)
    shares[best] = 1
    answer(telegram, shares, before[best].means)

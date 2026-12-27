# Fits, powers and shares, but with the raw fits. Nobody asked how long the rows are.
import math
from operator import mul

while is_open():
    wait()
    telegram = take()
    before = telegram.words[:telegram.at]
    asks = telegram.words[telegram.at].asks
    fits = [sum(map(mul, asks, word.offers)) for word in before]
    weight = [math.exp(f - max(fits)) for f in fits]
    total = sum(weight)
    shares = [w / total for w in weight]
    meaning = [sum(s * word.means[i] for s, word in zip(shares, before)) for i in range(8)]
    answer(telegram, shares, meaning)

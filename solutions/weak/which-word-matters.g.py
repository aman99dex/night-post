# Measured the operator's step once, in the smallest office, and wrote it down as 6.
import math
from operator import mul

while is_open():
    wait()
    telegram = take()
    before = telegram.words[:telegram.at]
    asks = telegram.words[telegram.at].asks
    weight = [math.exp(sum(map(mul, asks, word.offers)) / 6) for word in before]
    total = sum(weight)
    shares = [w / total for w in weight]
    meaning = [sum(s * word.means[i] for s, word in zip(shares, before)) for i in range(8)]
    answer(telegram, shares, meaning)

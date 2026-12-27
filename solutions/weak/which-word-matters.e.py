# The right points, but it also listens to the words that come after.
import math
from operator import mul

while is_open():
    wait()
    telegram = take()
    n = telegram.at
    asks = telegram.words[n].asks
    weight = [math.exp(sum(map(mul, asks, word.offers)) / math.sqrt(len(asks))) for word in telegram.words]
    total = sum(weight)
    shares = [w / total for w in weight[:n]]
    shares[-1] += 1 - sum(shares)
    meaning = [sum(s * word.means[i] for s, word in zip(shares, telegram.words)) for i in range(8)]
    answer(telegram, shares, meaning)

import math
from operator import mul

def fit(a, b):
    return sum(map(mul, a, b))

while is_open():
    wait()
    telegram = take()
    before = telegram.words[:telegram.at]
    asks = telegram.words[telegram.at].asks
    luck = math.sqrt(len(asks))          # what two unrelated rows give by chance
    points = [fit(asks, word.offers) / luck for word in before]
    weight = [math.exp(p) for p in points]
    total = sum(weight)
    shares = [w / total for w in weight]
    meaning = [0.0] * 8
    for share, word in zip(shares, before):
        meaning = [m + share * x for m, x in zip(meaning, word.means)]
    answer(telegram, shares, meaning)

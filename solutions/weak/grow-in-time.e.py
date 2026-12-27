# knows when the crowd comes, but forgets how long filling takes
from math import ceil
usual = [sorted(night[m] for night in HISTORY)[2] for m in range(MINUTES)]
tie(13)
while is_open():
    now = minute()
    ahead = usual[now.number + 1 : now.number + 4]
    fly(ceil(max(max(ahead, default=0) * 1.2, now.asks * 1.1 + now.waiting) / EACH))

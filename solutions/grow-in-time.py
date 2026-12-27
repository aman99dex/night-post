from math import ceil

# What a usual night looks like: the middle one of the last five.
usual = []
for m in range(MINUTES):
    usual.append(sorted(night[m] for night in HISTORY)[2])

tie(13)     # for the crowds that nobody can know
while is_open():
    now = minute()
    ahead = usual[now.number + 1 : now.number + FILL + 4]
    known = max(ahead, default=0)
    need = max(known * 1.2, now.asks * 1.1 + now.waiting)
    fly(ceil(need / EACH))

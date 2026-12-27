from math import ceil

def expected(minute_number):
    total = 0
    for night in HISTORY:
        total += max(night[max(0, minute_number - 1) : minute_number + 2])
    return total / len(HISTORY)

plan = [expected(m) for m in range(MINUTES)]
tie(15)
while is_open():
    now = minute()
    soon = plan[now.number + 1 : now.number + 1 + FILL + 1]
    need = max([now.asks + now.waiting] + soon)
    fly(ceil(need * 1.15 / EACH) + 1)

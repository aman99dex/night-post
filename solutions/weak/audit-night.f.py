# A limit, but a loose one: customers earn requests faster than the contract says.
index = {}      # customer -> receipts
read = 0
saved = {}
last = {}

def allowed(request):
    who = request.inspector
    have = AT_ONCE
    if who in saved:
        have = min(AT_ONCE, saved[who] + (request.at - last[who]) / EVERY * 1.3)
    last[who] = request.at
    saved[who] = have - 1 if have >= 1 else have
    return have >= 1

while is_open():
    wait()
    while read < pages():
        for entry in read_page(read):
            index.setdefault(entry.customer, []).append(entry.receipt)
        read += 1
    batch = []
    numbers = []
    for _ in range(waiting()):
        if len(numbers) > CARRY - 20:
            break
        request = take()
        if is_paid(request):
            finish(request)
        elif not allowed(request):
            turn_away(request)
        else:
            mine = index.get(request.customer, [])
            batch.append((request, mine))
            numbers += mine
    if not batch:
        continue
    coins = archive(numbers)
    for request, mine in batch:
        pay(request, sum(coins[n] for n in mine))
        finish(request)

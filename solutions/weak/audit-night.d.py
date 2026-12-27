# Reads the ledger once, at the start.
index = {}      # customer -> receipts
read = 0
saved = {}
last = {}

def allowed(request):
    who = request.inspector
    have = AT_ONCE
    if who in saved:
        have = min(AT_ONCE, saved[who] + (request.at - last[who]) / EVERY)
    last[who] = request.at
    saved[who] = have - 1 if have >= 1 else have
    return have >= 1

for n in range(pages()):
    for entry in read_page(n):
        index.setdefault(entry.customer, []).append(entry.receipt)
while is_open():
    wait()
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

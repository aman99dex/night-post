seen = set()
while is_open():
    wait()
    r = next_request()
    if r.key not in seen:
        pay(r)
        seen.add(r.key)
    finish(r)

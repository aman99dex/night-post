# everything at once, then again what is missing
missing = set(range(MESSAGES))
while is_open():
    for n in sorted(missing):
        send(n)
    while True:
        got = listen(7000)
        if got is None:
            break
        missing.discard(got)

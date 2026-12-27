while is_open():
    wait()
    r = next_request()
    if not ledger_has(r.key):
        pay(r)
        ledger_write(r.key)
    finish(r)

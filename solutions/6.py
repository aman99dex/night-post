while is_open():
    wait()
    r = next_request()
    if not ledger_has(r.key):
        pay_and_write(r)
    finish(r)

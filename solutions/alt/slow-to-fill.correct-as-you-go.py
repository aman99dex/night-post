# Bells ring after twice the flutter. Guns: starts from the label, looks after every charge and learns from it
from math import log
rc = {}
while is_open():
    wait()
    for cord in CORDS:      # every time, it costs almost nothing
        tune(cord, 2 * cord.flutter * 1000 / cord.uf / 1.1)
    call = take()
    gun, want = call.gun, call.need
    slow = rc.get(gun.id, gun.ohms * gun.uf / 1000 * 0.5)
    now = volts(gun)
    while now < want * 0.95:
        ms = slow * log((SUPPLY - now) / (SUPPLY - want))
        charge(gun, ms)
        after = volts(gun)
        slow = ms / log((SUPPLY - now) / (SUPPLY - after))
        now = after
    rc[gun.id] = slow
    fire(call)

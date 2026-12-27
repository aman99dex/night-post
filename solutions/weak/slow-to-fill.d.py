# Measures how fast a gun fills, and then counts on in a straight line
from math import log, sqrt
speed = {}
while is_open():
    wait()
    for cord in CORDS:
        tune(cord, sqrt(cord.flutter * cord.pull) / log(3) * 1000 / cord.uf)
    call = take()
    gun = call.gun
    now = volts(gun)
    if gun.id not in speed:
        test = gun.ohms * gun.uf / 1000 * 0.1
        charge(gun, test)
        after = volts(gun)
        speed[gun.id] = (after - now) / test
        now = after
    charge(gun, max(0, (call.need - now) / speed[gun.id]))
    fire(call)

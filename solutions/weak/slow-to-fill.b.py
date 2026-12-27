# Fills a little, looks, fills a little more, until it is enough
from math import log, sqrt
while is_open():
    wait()
    for cord in CORDS:
        tune(cord, sqrt(cord.flutter * cord.pull) / log(3) * 1000 / cord.uf)
    call = take()
    gun = call.gun
    while volts(gun) < call.need * 0.95:
        charge(gun, gun.ohms * gun.uf / 1000 * 0.1)
    fire(call)

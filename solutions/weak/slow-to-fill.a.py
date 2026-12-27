# The right curve, but it believes the label and forgets what is still in the gun
from math import log, sqrt
while is_open():
    wait()
    for cord in CORDS:
        tune(cord, sqrt(cord.flutter * cord.pull) / log(3) * 1000 / cord.uf)
    call = take()
    gun = call.gun
    charge(gun, gun.ohms * gun.uf / 1000 * -log(1 - call.need / SUPPLY))
    fire(call)

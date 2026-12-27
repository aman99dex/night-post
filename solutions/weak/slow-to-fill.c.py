# Perfect guns, but every cord gets the same resistor
from math import log

for cord in CORDS:
    tune(cord, 10000)

slow = {}       # gun -> its real time constant in ms, whatever the label says

def fill(gun, want):
    now = volts(gun)
    if gun.id not in slow:
        test = gun.ohms * gun.uf / 1000 * 0.1
        charge(gun, test)
        after = volts(gun)
        slow[gun.id] = test / log((SUPPLY - now) / (SUPPLY - after))
        now = after
    if now < want:
        charge(gun, slow[gun.id] * log((SUPPLY - now) / (SUPPLY - want)))

while is_open():
    wait()
    call = take()
    fill(call.gun, call.need)
    fire(call)

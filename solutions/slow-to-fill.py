from math import log, sqrt

# The bell rings after slow * log(3): longer than a flutter, shorter than a pull
known = {}      # cord -> the flutter and pull it was tuned for

def tune_all():
    for cord in CORDS:
        if known.get(cord.id) != (cord.flutter, cord.pull):
            known[cord.id] = (cord.flutter, cord.pull)
            ring = sqrt(cord.flutter * cord.pull)
            tune(cord, ring / log(3) * 1000 / cord.uf)

tune_all()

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
    tune_all()      # a cord can change during the night
    call = take()
    fill(call.gun, call.need)
    fire(call)

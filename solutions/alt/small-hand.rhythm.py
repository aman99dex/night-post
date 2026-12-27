# A fixed rhythm: the share of on-time gives the average current. No meter needed
from math import exp
while is_open():
    wait()
    o = take()
    home = 25 / o.high
    rig(o, 4.3 / 0.015, home)
    full = 24 / o.ohms
    middle = (o.low * o.high) ** 0.5
    slow = o.henry / o.ohms * 1000
    switch(True)
    if full <= o.high:
        pause(5 * slow + o.hold)
        let_go(o)
        continue
    while amps() < middle:
        pause(0.5)
    # one ms on wins what the way home loses in off ms
    gain = (full - middle) / slow
    loss = middle / (o.henry / (o.ohms + home) * 1000)
    end = clock() + o.hold + 1
    while clock() < end:
        switch(False)
        pause(gain * 2 / (gain + loss))
        switch(True)
        pause(loss * 2 / (gain + loss))
    let_go(o)

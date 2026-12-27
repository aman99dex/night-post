# Clerks can be fooled. Only my own eyes count, and the makers.
from math import log

SURE = log(0.95 / 0.05)
while is_open():
    wheel = next_wheel()
    odds = log(wheel.before / (1 - wheel.before))
    while -SURE < odds < SURE:
        odds += log(0.7 / 0.5) if spin(wheel) else log(0.3 / 0.5)
    if odds > 0:
        say_bent(wheel)
    else:
        say_fair(wheel)

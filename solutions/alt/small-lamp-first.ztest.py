# two proportion z test, 5 percent for the first hours, then 10, then 20
from math import sqrt
while is_open():
    v = next_version()
    ns = nl = os = ol = 0
    verdict = None
    for h in range(15):
        share([5, 5, 10, 10, 20][min(h, 4)])
        r = hour()
        ns += r.new_sent
        nl += r.new_lost
        os += r.old_sent
        ol += r.old_lost
        if ns < 30:
            continue
        p = (nl + ol) / (ns + os)
        se = sqrt(max(p, 0.005) * (1 - p) * (1 / ns + 1 / os))
        if nl / ns - ol / os > 4 * se:
            verdict = "bad"
            break
    if verdict == "bad" or nl / ns - ol / os > 0.025:
        roll_back()
    else:
        keep()

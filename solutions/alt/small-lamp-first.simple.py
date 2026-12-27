# ten percent all the way, compare side by side, abort early on a big gap
while is_open():
    v = next_version()
    share(10)
    ns = nl = os = ol = 0
    for h in range(16):
        r = hour()
        ns += r.new_sent
        nl += r.new_lost
        os += r.old_sent
        ol += r.old_lost
        if ns > 100 and nl / ns > ol / os + 0.15:
            break
    if nl / ns > ol / os + 0.025:
        roll_back()
    else:
        keep()

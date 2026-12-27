# Compares fairly, but half the valley is the test.
while is_open():
    v = next_version()
    share(50)
    ns = nl = os = ol = 0
    for h in range(8):
        r = hour()
        ns += r.new_sent
        nl += r.new_lost
        os += r.old_sent
        ol += r.old_lost
    if nl / ns > ol / os + 0.02:
        roll_back()
    else:
        keep()

# A small share and a long wait, but a fixed line instead of the old version.
while is_open():
    v = next_version()
    share(10)
    sent = lost = 0
    for h in range(8):
        r = hour()
        sent += r.new_sent
        lost += r.new_lost
    if lost > sent * 0.05:
        roll_back()
    else:
        keep()

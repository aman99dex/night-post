# A small share, but one hour is taken as proof.
while is_open():
    v = next_version()
    share(5)
    r = hour()
    if r.new_lost * r.old_sent > 1.5 * r.old_lost * r.new_sent:
        roll_back()
    else:
        keep()

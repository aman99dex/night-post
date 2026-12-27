# Empties the whole slot first. After a cut the same data goes on the same page again, and that is allowed: it can only become the same
# This file starts from the top after every power cut and every bite of the dog.
slot, version = noted('running') or (0, 1)      # the heart that is known to be healthy

def load(heart, other):
    """Fill the other slot. The note says how far we were."""
    done = noted('done')
    page = done[1] if done and done[0] == heart.version else 0
    if page == 0:
        for p in range(heart.pages):
            wipe(other, p)
            if p % 10 == 0:
                beat(slot)
    while page < heart.pages:
        beat(slot)
        for i in range(8):
            if page < heart.pages:
                try:
                    data = fetch(heart, page)
                except OSError:
                    continue
                write(other, page, data)
                page += 1
        note('done', (heart.version, page))

def install(heart):
    """True if the new heart is in and healthy."""
    global slot, version
    if heart.version <= version or not genuine(heart):
        return heart.version == version     # the power went after the switch
    other = 1 - slot
    load(heart, other)
    beat(slot)
    if check(other, heart.pages) != heart.check:
        return False
    note('trial', heart.version)
    for i in range(20):
        beat(other)
    note('running', (other, heart.version))
    slot, version = other, heart.version
    return True

heart = offer()
if heart and woke_by() == 'dog' and noted('trial') == heart.version:
    settle(heart, False)                    # it hung while we tried it

while is_open():
    beat(slot)
    heart = offer()
    if heart:
        settle(heart, install(heart))

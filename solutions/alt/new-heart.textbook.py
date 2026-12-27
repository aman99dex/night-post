# Resumes the download from a note, and never writes over a page that is not empty.
active, version = noted('active') or (0, 1)

def refuse(heart):
    settle(heart, False)
    note('trial', None)

def install(heart, slot):
    have = noted('have')
    first = have[1] if have and have[0] == heart.check else 0
    for page in range(first, heart.pages):
        if page % 8 == 0:
            beat(active)
        while True:
            try:
                data = fetch(heart, page)
                break
            except OSError:
                beat(active)
        if read(slot, page) is not None:
            wipe(slot, page)
        write(slot, page, data)
        note('have', (heart.check, page + 1))
    beat(active)

while is_open():
    beat(active)
    heart = offer()
    if heart is None:
        continue
    trial = noted('trial')
    if trial == heart.version and version == heart.version:
        settle(heart, True)
        note('trial', None)
        continue
    if trial == heart.version and woke_by() == 'dog':
        refuse(heart)
        continue
    if heart.version <= version or not genuine(heart):
        refuse(heart)
        continue
    slot = 1 - active
    if check(slot, heart.pages) != heart.check:
        install(heart, slot)
        if check(slot, heart.pages) != heart.check:
            refuse(heart)
            continue
    note('trial', heart.version)
    for _ in range(20):
        beat(slot)
    note('active', (slot, heart.version))
    active, version = slot, heart.version
    settle(heart, True)
    note('trial', None)

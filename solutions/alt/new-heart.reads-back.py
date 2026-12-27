# No note about pages. After a cut it looks at the slot itself, page by page, and repairs what is wrong
def running():
    return noted('running') or (0, 1)

def get(heart, page):
    while True:
        try:
            return fetch(heart, page)
        except OSError:
            beat(running()[0])

def handle(heart):
    slot, version = running()
    if heart.version == version:
        return True
    if heart.version < version or noted('bad') == heart.version or not genuine(heart):
        return False
    other = 1 - slot
    if check(other, heart.pages) != heart.check:
        if noted('loading') != heart.version:
            for page in range(heart.pages):
                if read(other, page) is not None:
                    wipe(other, page)
                if page % 20 == 0:
                    beat(slot)
            note('loading', heart.version)
        for page in range(heart.pages):
            if page % 15 == 0:
                beat(slot)
            data = get(heart, page) if read(other, page) is None else None
            if data is not None:
                write(other, page, data)
        if check(other, heart.pages) != heart.check:
            # something is torn: compare every page with the radio
            for page in range(heart.pages):
                data = get(heart, page)
                if read(other, page) != data:
                    wipe(other, page)
                    write(other, page, data)
                if page % 15 == 0:
                    beat(slot)
        if check(other, heart.pages) != heart.check:
            return False
    note('trying', heart.version)
    for i in range(25):
        beat(other)
    note('running', (other, heart.version))
    return True

if woke_by() == 'dog':
    note('bad', noted('trying'))
while is_open():
    beat(running()[0])
    heart = offer()
    if heart:
        settle(heart, handle(heart))

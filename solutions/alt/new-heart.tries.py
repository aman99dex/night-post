# As a boot loader does it: a slot on trial gets three starts to prove itself. Only then it becomes the main slot
state = noted('state') or {'main': 0, 'version': 1, 'trial': None, 'tries': 0}

def save(**change):
    state.update(change)
    note('state', state)

def fill(heart, slot):
    start = noted('page') or (0, 0)
    first = start[1] if start[0] == heart.version else 0
    for page in range(first, heart.pages):
        while True:
            try:
                data = fetch(heart, page)
                break
            except OSError:
                pass
        wipe(slot, page)
        write(slot, page, data)
        note('page', (heart.version, page + 1))
        if page % 5 == 0:
            beat(state['main'])

while is_open():
    beat(state['main'])
    heart = offer()
    if not heart:
        continue
    spare = 1 - state['main']
    if state['trial'] == heart.version:
        if state['tries'] >= 3:
            settle(heart, False)
            save(trial=None, tries=0)
            continue
        save(tries=state['tries'] + 1)
        for _ in range(20):
            beat(spare)
        save(main=spare, version=heart.version, trial=None, tries=0)
        settle(heart, True)
    elif heart.version == state['version']:
        settle(heart, True)         # settled in the notes, but the power went before we said so
    elif heart.version < state['version'] or not genuine(heart):
        settle(heart, False)
    else:
        fill(heart, spare)
        beat(state['main'])
        if check(spare, heart.pages) == heart.check:
            save(trial=heart.version, tries=0)
        else:
            settle(heart, False)

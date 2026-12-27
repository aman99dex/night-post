# Small spare, only two balloons, and a clear list of phases: calm, leave, drain.
LEASE = 6
SIGN = 4
home, other = 'east', 'west'
key_until = 0
phase = 'calm'
fails = 0
left_at = 0

while is_open():
    now = beat()
    need = load() // 50 + 2
    fails = 0 if probe(home) else fails + 1
    windy = wind(home) >= 5
    if phase == 'calm' and (windy or fails >= 2):
        phase = 'leave'
    if phase == 'leave' and not windy and fails == 0:
        phase = 'calm'

    rent(home, need)
    rent(other, 2 if phase == 'calm' else need)

    if phase == 'calm' or (phase == 'leave' and fails == 0):
        if lend_key(home, LEASE):
            key_until = now + LEASE
    target = home
    if phase == 'leave' and ready(other) >= need - 1 and probe(other):
        if fails == 0:
            if lend_key(home, 0):
                key_until = now
        phase = 'drain'
        left_at = now
    if phase == 'drain':
        target = other
        copied = behind(other)
        if now >= key_until and (copied == 0 or now - left_at > 12):
            if lend_key(other, LEASE):
                key_until = now + LEASE
                home, other = other, home
                phase = 'calm'
                fails = 0
                target = home
    sign(target, SIGN)
    next_beat()

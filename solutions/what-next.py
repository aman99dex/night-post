# The state is one number: what we do, whether a ship still waits, and a count to 31.
# The numbers of the phases are chosen so that no single spark turns ROAD into RAISE.
ROAD, CLEAR, RAISE, SHIPS, LOWER = 0, 1, 3, 2, 6


def pack(phase, wanted, count):
    return phase * 64 + wanted * 32 + min(count, 31)


def step(state, bell, car, on, gap, flat, up):
    phase = state // 64
    wanted = state // 32 % 2 == 1 or bell
    count = state % 32

    # Lamps and motor obey the bridge itself, never only the state.
    if phase == ROAD:
        if not flat:                            # this cannot be true, so a spark was here
            return pack(LOWER, wanted, 0), False, False, 'stop'
        if wanted and (count == 31 or not car):
            return pack(CLEAR, True, 0), False, False, 'stop'
        return pack(ROAD, wanted, count + 1), True, False, 'stop'

    if phase == CLEAR:                          # the last cars are still rolling
        if count >= 7 and not on:
            return pack(RAISE, wanted, 0), False, False, 'stop'
        return pack(CLEAR, wanted, count + 1), False, False, 'stop'

    if phase == RAISE:
        if up:
            return pack(SHIPS, False, 0), False, False, 'stop'
        if on:
            return pack(CLEAR, wanted, 0), False, False, 'stop'
        return pack(RAISE, wanted, 0), False, False, 'up'

    if phase == SHIPS and up:
        if gap or bell:
            count = 0
        if count > 2:                           # nobody else came in
            return pack(LOWER, False, 0), False, False, 'stop'
        return pack(SHIPS, False, count + 1), False, True, 'stop'

    # LOWER, and every number that nobody ever chose
    if flat:
        return pack(ROAD, wanted, 0), False, False, 'stop'
    if gap or on:
        return pack(LOWER, wanted, 0), False, False, 'stop'
    return pack(LOWER, wanted, 0), False, False, 'down'

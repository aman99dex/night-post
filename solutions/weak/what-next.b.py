# The same careful order, but a number that nobody chose simply stands still.
ROAD, CLEAR, RAISE, SHIPS, LOWER = 0, 1, 2, 3, 4


def pack(phase, wanted, count):
    return phase * 64 + wanted * 32 + min(count, 31)


def step(state, bell, car, on, gap, flat, up):
    phase = state // 64
    wanted = state // 32 % 2 == 1 or bell
    count = state % 32
    if phase == ROAD:
        if wanted and (count == 31 or not car):
            return pack(CLEAR, True, 0), False, False, 'stop'
        return pack(ROAD, wanted, count + 1), True, False, 'stop'
    if phase == CLEAR:
        if count >= 7 and not on:
            return pack(RAISE, wanted, 0), False, False, 'stop'
        return pack(CLEAR, wanted, count + 1), False, False, 'stop'
    if phase == RAISE:
        if up:
            return pack(SHIPS, False, 0), False, False, 'stop'
        return pack(RAISE, wanted, 0), False, False, 'up'
    if phase == SHIPS:
        if gap or bell:
            count = 0
        if count > 2:
            return pack(LOWER, False, 0), False, False, 'stop'
        return pack(SHIPS, False, count + 1), False, True, 'stop'
    if phase == LOWER:
        if flat:
            return pack(ROAD, wanted, 0), False, False, 'stop'
        return pack(LOWER, wanted, 0), False, False, 'down'
    return state, False, False, 'stop'

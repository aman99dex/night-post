# Two layers: a simple plan, and a shell that refuses anything dangerous.
from enum import Enum

class P(Enum):
    ROAD = 0
    WAIT = 1
    UP = 2
    SHIP = 3
    DOWN = 4

def plan(phase, want, n, car, on, gap, flat, up):
    match phase:
        case P.ROAD:
            if want and (n >= 25 or (not car and n > 3)):
                return P.WAIT, 0, 0
            return P.ROAD, n + 1, 'road'
        case P.WAIT:
            return (P.UP, 0, 0) if n >= 7 else (P.WAIT, n + 1, 0)
        case P.UP:
            return (P.SHIP, 0, 0) if up else (P.UP, 0, 'up')
        case P.SHIP:
            if gap:
                n = 0
            return (P.DOWN, 0, 0) if n > 4 else (P.SHIP, n + 1, 'ship')
        case P.DOWN:
            return (P.ROAD, 0, 0) if flat else (P.DOWN, 0, 'down')

def step(state, bell, car, on, gap, flat, up):
    n, rest = state % 32, state // 32
    want, code = rest % 2 == 1 or bell, rest // 2
    phase = P(code) if code < 5 else P.DOWN
    after, n, do = plan(phase, want, n, car, on, gap, flat, up)
    if phase == P.SHIP and after == P.SHIP:
        want = False
    # the shell
    if do == 'road' and not flat or do == 'ship' and not up or do == 'up' and on or do == 'down' and gap:
        do = 0
        after, n = P.DOWN, 0
    return (after.value * 2 + want) * 32 + min(n, 31), do == 'road', do == 'ship', do if do in ('up', 'down') else 'stop'

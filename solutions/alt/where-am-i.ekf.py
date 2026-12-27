from math import atan2, cos, hypot, sin

x, y, facing = START    # metres, metres, radians

def wrap(angle):
    # The same angle, written between -pi and pi.
    return atan2(sin(angle), cos(angle))

# How unsure the belief is, as a 3 by 3 table: x, y, facing.
unsure = ((0.0, 0.0, 0.0), (0.0, 0.0, 0.0), (0.0, 0.0, 0.0))

def times(a, b):
    return tuple(tuple(sum(p * q for p, q in zip(row, col)) for col in zip(*b)) for row in a)

def move(left, right):
    global x, y, facing, unsure
    left, right = roll(left, right)
    ahead = (left + right) / 2
    turned = (right - left) / AXLE
    middle = facing + turned / 2
    x += ahead * cos(middle)
    y += ahead * sin(middle)
    facing = wrap(facing + turned)
    shift = ((1, 0, -ahead * sin(middle)), (0, 1, ahead * cos(middle)), (0, 0, 1))
    grown = times(times(shift, unsure), tuple(zip(*shift)))
    way = abs(ahead) + abs(turned) * AXLE / 2
    extra = (0.0005 * way, 0.0005 * way, 0.0008 * way)
    unsure = tuple(tuple(grown[i][j] + (extra[i] if i == j else 0) for j in range(3)) for i in range(3))
    pin(x, y, facing)

def learn(slope, miss, noise):
    # One number was seen. slope says how it depends on x, y and facing.
    global x, y, facing, unsure
    P = unsure
    side = tuple(P[i][0] * slope[0] + P[i][1] * slope[1] + P[i][2] * slope[2] for i in range(3))
    size = slope[0] * side[0] + slope[1] * side[1] + slope[2] * side[2] + noise
    gain = (side[0] / size, side[1] / size, side[2] / size)
    x += gain[0] * miss
    y += gain[1] * miss
    facing = wrap(facing + gain[2] * miss)
    unsure = tuple(tuple(P[i][j] - gain[i] * side[j] for j in range(3)) for i in range(3))

def correct():
    for sight in look():
        c, s = cos(facing), sin(facing)
        dx, dy = sight.post.x - x, sight.post.y - y
        learn((-c, -s, -dx * s + dy * c), sight.ahead - (dx * c + dy * s), 0.1)
        c, s = cos(facing), sin(facing)
        dx, dy = sight.post.x - x, sight.post.y - y
        learn((s, -c, -dx * c - dy * s), sight.left - (-dx * s + dy * c), 0.1)
    pin(x, y, facing)

while is_open():
    wait()
    parcel = take()
    while hypot(parcel.x - x, parcel.y - y) > 0.2:
        turn = wrap(atan2(parcel.y - y, parcel.x - x) - facing)
        move(-turn * AXLE / 2, turn * AXLE / 2)
        step = min(1, hypot(parcel.x - x, parcel.y - y))
        move(step, step)
        correct()
    drop(parcel)

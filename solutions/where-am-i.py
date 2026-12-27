from math import atan2, cos, hypot, sin

x, y, facing = START    # metres, metres, radians

def wrap(angle):
    # The same angle, written between -pi and pi.
    return atan2(sin(angle), cos(angle))

def move(left, right):
    # The wheels count how far they rolled. Add it up.
    global x, y, facing
    left, right = roll(left, right)
    ahead = (left + right) / 2
    middle = facing + (right - left) / AXLE / 2
    x += ahead * cos(middle)
    y += ahead * sin(middle)
    facing = wrap(facing + (right - left) / AXLE)
    pin(x, y, facing)

def correct():
    # Compare where a post should be with where we see it.
    # Turn and shift the belief a part of the way, not all of it.
    global x, y, facing
    for sight in look():
        post = sight.post
        far = hypot(post.x - x, post.y - y)
        if far > 3:
            seen = facing + atan2(sight.left, sight.ahead)
            real = atan2(post.y - y, post.x - x)
            facing = wrap(facing + 0.2 * wrap(real - seen))
        c, s = cos(facing), sin(facing)
        x += 0.2 * (post.x - (x + sight.ahead * c - sight.left * s))
        y += 0.2 * (post.y - (y + sight.ahead * s + sight.left * c))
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

# Ignores the paper and spins every wheel 22 times.
while is_open():
    wheel = next_wheel()
    reds = 0
    for _ in range(22):
        reds += spin(wheel)
    if reds > 13:
        say_bent(wheel)
    else:
        say_fair(wheel)

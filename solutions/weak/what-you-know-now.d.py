# No notes, no spins: only what is known about the maker.
while is_open():
    wheel = next_wheel()
    if wheel.before > 0.4:
        say_bent(wheel)
    else:
        say_fair(wheel)

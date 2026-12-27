# Those who walk against the wind first. A small lean counts less than a big one.
while is_open():
    evening = next_evening()
    guests = sorted(evening.guests, key=lambda guest: (guest.lean, guest.at))
    for guest in guests[:evening.lamps]:
        give_lamp(guest)
    open_door(evening)

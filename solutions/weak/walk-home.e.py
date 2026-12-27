# On average, where does the walk go? Follow the lean for as long as the way is.
while is_open():
    evening = next_evening()
    guests = sorted(evening.guests, key=lambda guest: guest.at + (2 * guest.lean - 1) * guest.home)
    for guest in guests[:evening.lamps]:
        give_lamp(guest)
    open_door(evening)

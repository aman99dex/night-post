# Half way is an even chance: compare the way to the water with the way home.
while is_open():
    evening = next_evening()
    guests = sorted(evening.guests, key=lambda guest: guest.at / guest.home)
    for guest in guests[:evening.lamps]:
        give_lamp(guest)
    open_door(evening)

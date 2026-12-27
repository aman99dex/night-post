# The right rule for a straight pier. The inn is only one door, so leave it out.
def home_first(guest):
    if guest.lean == 0.5:
        return guest.at / guest.home
    r = (1 - guest.lean) / guest.lean
    return (1 - r ** guest.at) / (1 - r ** guest.home)

while is_open():
    evening = next_evening()
    guests = sorted(evening.guests, key=home_first)
    for guest in guests[:evening.lamps]:
        give_lamp(guest)
    open_door(evening)

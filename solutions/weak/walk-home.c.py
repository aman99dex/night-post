# Watch everybody walk ten times.
while is_open():
    evening = next_evening()
    homes = {}
    for guest in evening.guests:
        homes[guest.id] = sum([1 for _ in range(10) if watch(guest)])
    guests = sorted(evening.guests, key=lambda guest: homes[guest.id])
    for guest in guests[:evening.lamps]:
        give_lamp(guest)
    open_door(evening)

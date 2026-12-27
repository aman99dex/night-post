# textbook clock, and page faults per tick decide how many clerks may sit
hand = 0

def victim():
    global hand
    while True:
        spot = look(hand)
        here, hand = hand, (hand + 1) % SPOTS
        if spot.page is None or not spot.used:
            return here
        wipe(here)

waiting_room = list(range(CLERKS))
seated = []
WINDOW = 25000
faults, start = 0, clock()
call_in(waiting_room[0])
seated.append(waiting_room.pop(0))

while is_open():
    page = work(1000)
    if page is not None:
        bring(page, victim())
        faults += 1
    if clock() - start < WINDOW:
        continue
    busy = faults * 1000 / (clock() - start)
    seated = [n for n in seated if clerk(n).left > 0]
    if busy > 0.7 and len(seated) > 1:
        n = seated.pop()
        send_home(n)
        waiting_room.insert(0, n)
    elif busy < 0.4 and waiting_room:
        n = waiting_room.pop(0)
        call_in(n)
        seated.append(n)
    faults, start = 0, clock()

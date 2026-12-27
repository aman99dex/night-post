# remembers in which round each spot was last seen used, and throws out the oldest
age = [0] * SPOTS
turn = 0

def sweep():
    global turn
    turn += 1
    for i in range(SPOTS):
        spot = look(i)
        if spot.used:
            age[i] = turn
            wipe(i)

def oldest():
    i = age.index(min(age))
    if look(i).used:
        sweep()
        i = age.index(min(age))
    age[i] = turn
    return i

room, home = [], list(range(CLERKS))
def let_in():
    if home:
        n = home.pop(0)
        call_in(n)
        room.append(n)

let_in()
since, carried, k = clock(), 0, 0
while is_open():
    page = work(1000)
    if page:
        k += 1
        if k % 8 == 0:
            sweep()
        bring(page, oldest())
        carried += 1000
    past = clock() - since
    if past < 20000:
        continue
    for n in room[:]:
        if clerk(n).left == 0:
            room.remove(n)
    if carried > past * .75 and len(room) > 1:
        n = room.pop()
        send_home(n)
        home.insert(0, n)
    elif carried < past * .5:
        let_in()
    since, carried = clock(), 0

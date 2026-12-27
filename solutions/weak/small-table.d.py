# watches the table, but throws out the page that came first
hand = 0

def free_spot():
    global hand
    i = hand
    hand = (hand + 1) % SPOTS
    return i

room = []                      # the clerks at the table, newest last
home = list(range(CLERKS))     # the others, next one last
home.reverse()

def let_in():
    if home:
        n = home.pop()
        call_in(n)
        room.append(n)

let_in()
since, carried = clock(), 0
while is_open():
    page = work(1000)
    if page:
        bring(page, free_spot())
        carried += 1000
    past = clock() - since
    if past < 20000:
        continue
    for n in room[:]:
        if clerk(n).left == 0:
            room.remove(n)
    if carried > past * .8 and len(room) > 1:
        n = room.pop()         # the table is too small for all of them
        send_home(n)
        home.append(n)
    elif carried < past * .5:
        let_in()
    since, carried = clock(), 0

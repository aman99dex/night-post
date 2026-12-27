LEASE = 1500

def open_desk(desk):
    desk.keys = {}                       # bell -> (number, until)
    desk.paper.setdefault('last', 0)     # the numbers must go on after the desk forgot

def on_ask(desk, ask):
    key = desk.keys.get(ask.bell)
    if key and clock() < key[1]:
        return None
    desk.paper['last'] += 1
    number = desk.paper['last']
    desk.keys[ask.bell] = (number, clock() + LEASE)
    return number

def mine(desk, key):
    now = desk.keys.get(key.bell)
    return now is not None and now[0] == key.number

def on_renew(desk, key):
    if not mine(desk, key):
        return False
    desk.keys[key.bell] = (key.number, clock() + LEASE)
    return True

def on_return(desk, key):
    if mine(desk, key):
        del desk.keys[key.bell]

def open_shelf(shelf):
    shelf.highest = {}

def newest(shelf, note):
    # The shelf never asks who holds the key. It only refuses a number lower than one it has seen.
    if note.number < shelf.highest.get(note.bell, 0):
        return False
    shelf.highest[note.bell] = note.number
    return True

def on_read(shelf, note):
    return True     # reading changes nothing

def on_write(shelf, note):
    return newest(shelf, note)

# A longer time on the key, so that a sleeper still has it when he wakes.
LEASE = 9000

def open_desk(desk):
    desk.keys = {}

def on_ask(desk, ask):
    key = desk.keys.get(ask.bell)
    if key and clock() < key[1]:
        return None
    desk.keys[ask.bell] = (ask.ringer, clock() + LEASE)
    return 1

def on_renew(desk, key):
    if desk.keys.get(key.bell, (None, 0))[0] != key.ringer:
        return False
    desk.keys[key.bell] = (key.ringer, clock() + LEASE)
    return True

def on_return(desk, key):
    if desk.keys.get(key.bell, (None, 0))[0] == key.ringer:
        del desk.keys[key.bell]

def open_shelf(shelf):
    pass

def on_read(shelf, note):
    return True

def on_write(shelf, note):
    return True

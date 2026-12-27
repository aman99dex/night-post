# No numbers at all on the shelf: only the ringer who read last may write.
LEASE = 1500

def open_desk(desk):
    desk.keys = {}

def on_ask(desk, ask):
    who, until = desk.keys.get(ask.bell, (None, 0))
    if clock() < until:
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
    shelf.reader = {}

def on_read(shelf, note):
    shelf.reader[note.bell] = note.ringer
    return True

def on_write(shelf, note):
    return shelf.reader.get(note.bell) == note.ringer

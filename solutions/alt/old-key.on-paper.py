# The desk keeps everything on paper. One small class does the check for the shelf.
LEASE = 2000

class Fence:
    def __init__(self):
        self.top = {}

    def lets(self, bell, number):
        if number < self.top.get(bell, -1):
            return False
        self.top[bell] = number
        return True

def open_desk(desk):
    if 'keys' not in desk.paper:
        desk.paper['keys'] = {}
        desk.paper['count'] = 0

def on_ask(desk, ask):
    keys = desk.paper['keys']
    if ask.bell in keys:
        number, until = keys[ask.bell]
        if until > clock():
            return None
    desk.paper['count'] += 1
    keys[ask.bell] = (desk.paper['count'], clock() + LEASE)
    return desk.paper['count']

def on_renew(desk, key):
    held = desk.paper['keys'].get(key.bell)
    if held and held[0] == key.number:
        desk.paper['keys'][key.bell] = (key.number, clock() + LEASE)
        return True
    return False

def on_return(desk, key):
    held = desk.paper['keys'].get(key.bell)
    if held and held[0] == key.number:
        desk.paper['keys'].pop(key.bell)

def open_shelf(shelf):
    shelf.fence = Fence()

def on_read(shelf, note):
    return shelf.fence.lets(note.bell, note.number)

def on_write(shelf, note):
    return shelf.fence.lets(note.bell, note.number)

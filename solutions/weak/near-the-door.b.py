# one key for each path

def key_of(ask):
    return ask.path

def find(ask):
    key = key_of(ask)
    page = look(ask.port, key)
    if page:
        return page
    page = look(ISLAND, key)
    if page is None:
        page = bring(ask)
        key = key_of(ask)
        keep(ISLAND, key, page, page.good_for)
    keep(ask.port, key, page, page.good_for - page.age)
    return page

while is_open():
    note = next_note()
    if note.kind == 'ask':
        give(note, find(note))
    else:
        wipe(ISLAND, note.path)
        for port in range(PORTS):
            wipe(port, note.path)

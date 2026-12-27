# lang and size are what matters

def key_of(ask):
    return (ask.path, ask.lang, ask.size)

def find(ask):
    key = key_of(ask)
    page = look(ask.port, key)
    if page:
        return page
    page = look(ISLAND, key)
    if page is None:
        page = bring(ask)
        key = key_of(ask)
        keep(ISLAND, key, page, max(60, page.good_for))
    keep(ask.port, key, page, max(60, page.good_for) - page.age)
    return page

while is_open():
    note = next_note()
    if note.kind == 'ask':
        give(note, find(note))
    else:
        wipe(ISLAND, note.path)
        for port in range(PORTS):
            wipe(port, note.path)

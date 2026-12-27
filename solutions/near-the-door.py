used = {}      # path -> the names of what the house looked at

def key_of(ask):
    names = used.get(ask.path)
    if names is None:
        return None
    parts = [ask.path]
    for name in names:
        parts.append(str(getattr(ask, name)))
    return '|'.join(parts)

def find(ask):
    key = key_of(ask)
    page = look(ask.port, key)
    if page:
        return page
    page = look(ISLAND, key)
    if page is None:
        page = bring(ask)
        used[ask.path] = page.used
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

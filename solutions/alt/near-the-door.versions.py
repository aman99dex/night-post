# Never wipes: every change gives the path a new version, and the version is part of the key.
version = {}
names = {}

while is_open():
    note = next_note()
    if note.kind == 'changed':
        version[note.path] = version.get(note.path, 1) + 1
        continue
    key = None
    page = None
    if note.path in names:
        key = f'{note.path} v{version.get(note.path, 1)}'
        for n in names[note.path]:
            key += f' {n}={getattr(note, n)}'
        page = look(note.port, key)
        if page is None:
            page = look(ISLAND, key)
            if page:
                keep(note.port, key, page, page.good_for - page.age)
    if page is None:
        page = bring(note)
        names[note.path] = page.used
        key = f'{note.path} v{version.get(note.path, 1)}'
        for n in page.used:
            key += f' {n}={getattr(note, n)}'
        if page.good_for:
            keep(ISLAND, key, page, page.good_for)
            keep(note.port, key, page, page.good_for)
    give(note, page)

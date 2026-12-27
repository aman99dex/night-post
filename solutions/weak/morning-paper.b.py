# Copies for small writers and fetches from big ones, but forgets that a note can come both ways.
while is_open():
    wait()
    item = take()
    if item.kind == 'note':
        if item.writer.readers <= 200:
            put(item.note, readers_of(item.writer))
    else:
        notes = box(item.reader)[:10]
        for writer in follows(item.reader):
            if writer.readers > 200:
                notes.extend(page(writer))
        notes.sort(key=lambda note: note.id, reverse=True)
        reply(item, notes[:10])

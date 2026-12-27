MANY = 200      # above this many readers, nobody copies the note: readers fetch it

def newest(lists):
    seen = {}
    for notes in lists:
        for note in notes:
            seen[note.id] = note
    ids = sorted(seen, reverse=True)
    return [seen[i] for i in ids[:10]]

while is_open():
    wait()
    item = take()
    if item.kind == 'note':
        if item.writer.readers <= MANY:
            put(item.note, readers_of(item.writer))
    else:
        parts = [box(item.reader)[:10]]
        for writer in follows(item.reader):
            if writer.readers > MANY:
                parts.append(page(writer))
        reply(item, newest(parts))

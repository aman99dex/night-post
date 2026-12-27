# Copies every note into every box the moment it is written.
while is_open():
    wait()
    item = take()
    if item.kind == 'note':
        put(item.note, readers_of(item.writer))
    else:
        reply(item, box(item.reader)[:10])

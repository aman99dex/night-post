# Copies every note, in small portions, and lets readers go first.
todo = []
while is_open():
    if not todo or waiting():
        wait()
        item = take()
        if item.kind == 'note':
            todo.append([item.note, readers_of(item.writer)])
        else:
            reply(item, box(item.reader)[:10])
    else:
        note, readers = todo[0]
        put(note, readers[:200])
        todo[0][1] = readers[200:]
        if not todo[0][1]:
            todo.pop(0)

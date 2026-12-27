# Decides who is famous the first time it meets a writer, and never looks again.
famous = {}
def is_famous(writer):
    if writer.name not in famous:
        famous[writer.name] = writer.readers > 200
    return famous[writer.name]

while is_open():
    wait()
    item = take()
    if item.kind == 'note':
        if not is_famous(item.writer):
            put(item.note, readers_of(item.writer))
    else:
        seen = {note.id: note for note in box(item.reader)[:10]}
        for writer in follows(item.reader):
            if is_famous(writer):
                for note in page(writer):
                    seen[note.id] = note
        ids = sorted(seen, reverse=True)
        reply(item, [seen[i] for i in ids[:10]])

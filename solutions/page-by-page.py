# The ticket says where the reader stopped, not how many notes were read.
LOOK = 150   # one page never looks at more notes than this

def page(request):
    size = min(request.size, TRAY)
    notes = read_after(request.ticket, size if request.kind is None else LOOK)
    found = []
    for note in notes:
        if request.kind in (None, note.kind):
            found.append(note)
        if len(found) == size:
            return found, (note.day, note.number)
    if len(notes) < min(size, LOOK):
        return found, None
    return found, (notes[-1].day, notes[-1].number)

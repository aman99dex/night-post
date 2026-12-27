# Always fills the page, however long that takes.
def page(request):
    size = min(request.size, TRAY)
    place = request.ticket
    found = []
    while True:
        notes = read_after(place, TRAY)
        if not notes:
            return found, None
        for note in notes:
            place = (note.day, note.number)
            if request.kind in (None, note.kind):
                found.append(note)
                if len(found) == size:
                    return found, place

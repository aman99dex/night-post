# Quick to find, but a day is not one note.
def page(request):
    notes = read_after(request.ticket, min(request.size, TRAY))
    found = [n for n in notes if request.kind in (None, n.kind)]
    if not notes:
        return found, None
    return found, (notes[-1].day,)

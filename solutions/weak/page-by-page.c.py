# A short page must be the last one.
def page(request):
    size = min(request.size, TRAY)
    notes = read_after(request.ticket, size)
    found = [n for n in notes if request.kind in (None, n.kind)]
    if len(found) < size:
        return found, None
    return found, (notes[-1].day, notes[-1].number)

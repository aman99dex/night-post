# Copies the whole board for each reader at the first page.
copies = {}
def page(request):
    at = request.ticket or 0
    if not at:
        rows, place = [], None
        while True:
            more = read_after(place, 1000)
            rows += [n for n in more if request.kind in (None, n.kind)]
            if len(more) < 1000:
                break
            place = (more[-1].day, more[-1].number)
        copies[request.reader] = rows
    size = min(request.size, TRAY)
    rows = copies[request.reader][at:at + size]
    return rows, at + size if len(rows) == size else None

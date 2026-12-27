# Reads one tray at a time, passes on whatever fits, and says so with the ticket.
def page(request):
    limit = max(1, min(request.size, TRAY))
    place = tuple(request.ticket) if request.ticket else None
    found = []
    for _ in range(5):
        rows = read_after(place, limit)
        if not rows:
            return found, None
        for row in rows:
            if request.kind is not None and row.kind != request.kind:
                place = (row.day, row.number)
                continue
            if len(found) == limit:
                return found, place
            found.append(row)
            place = (row.day, row.number)
    return found, place

def page(request):
    size = min(request.size, TRAY)
    rows = read_after(request.ticket, size)
    if not rows:
        return [], None
    return [r for r in rows if request.kind in (None, r.kind)], (rows[-1].day, rows[-1].number)

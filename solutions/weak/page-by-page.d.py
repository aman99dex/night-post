# Skips, and remembers what this reader has seen, so that nothing comes twice.
seen = {}
def page(request):
    skip = request.ticket or 0
    size = min(request.size, TRAY)
    if not skip:
        seen[request.reader] = set()
    notes = skip_read(skip, size)
    old = seen[request.reader]
    found = [n for n in notes if request.kind in (None, n.kind) and n.number not in old]
    for n in found:
        old.add(n.number)
    return found, skip + len(notes) if notes else None

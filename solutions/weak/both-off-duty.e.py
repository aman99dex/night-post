# Every check is right, and everybody is equal. Who reads for long is sent back again and again.
log = []
def on_finish(visit):
    if not visit.wrote:
        return True
    read = set(visit.read)
    drawers = set(visit.searched)
    for pages in log[visit.saw:]:
        for page in pages:
            if page in read or page[0] in drawers:
                return False
    log.append(list(visit.wrote))
    return True

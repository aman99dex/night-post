page_changed = {}      # page -> number of the last visit that changed it
drawer_changed = {}    # drawer -> number of the last visit that changed anything in it
first = {}             # who goes first now: his id -> the pages that he needs

def still_true(visit):
    for page in visit.read:
        if page_changed.get(page, 0) > visit.saw:
            return False
    for drawer in visit.searched:
        if drawer_changed.get(drawer, 0) > visit.saw:
            return False
    return True

def on_finish(visit):
    if visit.wrote:            # who changes nothing may always go: his copy was true for one moment
        for id, pages in first.items():
            if id != visit.id and any(page in pages for page in visit.wrote):
                return False
        if not still_true(visit):
            if visit.back >= 1 and not first:
                first[visit.id] = set(visit.read)    # unlucky twice: the others leave his pages alone now
            return False
        number = count() + 1
        for page in visit.wrote:
            page_changed[page] = number
            drawer_changed[page[0]] = number
    first.pop(visit.id, None)
    return True

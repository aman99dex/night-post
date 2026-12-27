page_changed = {}      # page -> number of the last visit that changed it
drawer_changed = {}    # drawer -> number of the last visit that changed anything in it

def on_finish(visit):
    if not visit.wrote:
        return True    # his copy was true for one moment, and he changes nothing
    for page in visit.wrote:    # two people changed the same page
        if page_changed.get(page, 0) > visit.saw:
            return False
    number = count() + 1
    for page in visit.wrote:
        page_changed[page] = number
        drawer_changed[page[0]] = number
    return True

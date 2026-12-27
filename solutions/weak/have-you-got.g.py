# Everything right, but nobody ever sends a boy: each old copy makes the customers wait on the stairs.
differs = {}
shelf = {}
checked = {}
while is_open():
    wait()
    request = take()
    key = copy = None
    if request.sheet in differs:
        key = (request.sheet,) + tuple(getattr(request, f) for f in differs[request.sheet])
        copy = shelf.get(key)
    if copy is None or clock() - checked[key] > copy.good_for:
        sheet = climb(request, copy.stamp if copy else request.has)
        if sheet.same and not copy:
            nod(request)
            continue
        if sheet.own:
            hand(request, sheet)
            continue
        differs[sheet.name] = sheet.differs
        key = (sheet.name,) + tuple(getattr(request, f) for f in sheet.differs)
        checked[key] = sheet.at
        if not sheet.same:
            shelf[key] = copy = sheet
    if copy.stamp == request.has:
        nod(request)
    else:
        hand(request, copy)

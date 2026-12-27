# To be safe, a copy is only for a customer who is the same in every way.
shelf = {}
while is_open():
    wait()
    request = take()
    key = (request.sheet, request.who, request.tongue, request.print, request.coat)
    sheet = shelf.get(key)
    if sheet is None or clock() - sheet.at > sheet.good_for:
        sheet = shelf[key] = climb(request)
    if sheet.stamp == request.has:
        nod(request)
    else:
        hand(request, sheet)

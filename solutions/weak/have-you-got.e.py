# Knows tongue and print, respects good_for, but keeps the sheets of single persons too.
shelf = {}
while is_open():
    wait()
    request = take()
    key = (request.sheet, request.tongue, request.print)
    sheet = shelf.get(key)
    if sheet is None or clock() - sheet.at > sheet.good_for:
        sheet = shelf[key] = climb(request)
    if sheet.stamp == request.has:
        nod(request)
    else:
        hand(request, sheet)

# Respects the time on the paper, but thinks a name is enough.
shelf = {}
while is_open():
    wait()
    request = take()
    sheet = shelf.get(request.sheet)
    if sheet is None or clock() - sheet.at > sheet.good_for:
        sheet = climb(request)
        if not sheet.own:
            shelf[request.sheet] = sheet
    hand(request, sheet)

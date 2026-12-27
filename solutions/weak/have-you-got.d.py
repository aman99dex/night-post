# Never trusts a copy: asks with the stamp every time. Nothing is ever old.
while is_open():
    wait()
    request = take()
    sheet = climb(request, request.has)
    if sheet.same:
        nod(request)
    else:
        hand(request, sheet)

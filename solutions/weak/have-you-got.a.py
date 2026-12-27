# Keeps every sheet for ever.
shelf = {}
while is_open():
    wait()
    request = take()
    key = (request.sheet, request.tongue, request.print)
    if key not in shelf:
        shelf[key] = climb(request)
    hand(request, shelf[key])

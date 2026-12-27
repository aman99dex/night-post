# Keep copies. The paper itself says how long to trust it and for whom it is right.
differs = {}   # sheet name -> the fields of a request that change the text
shelf = {}     # (name, those fields) -> the newest sheet with lines on it
checked = {}   # same key -> the tick when the printing room last said it is right
busy = set()   # keys a boy is out for

def key_of(request):
    fields = differs.get(request.sheet)
    if fields is None:
        return None
    return (request.sheet,) + tuple(getattr(request, f) for f in fields)

def keep(sheet):
    if sheet.own:
        return
    differs[sheet.name] = sheet.differs
    key = key_of(sheet.request)
    if not sheet.same:
        shelf[key] = sheet
    checked[key] = sheet.at
    busy.discard(key)

def serve(request):
    key = key_of(request)
    copy = shelf.get(key) if key else None
    if copy:
        age = clock() - checked[key]
        if age > copy.good_for:
            if age < copy.good_for + copy.grace - 50:
                if key not in busy and send_boy(request, copy.stamp):
                    busy.add(key)
            else:
                keep(climb(request, copy.stamp))
                copy = shelf[key]
    else:
        copy = climb(request, request.has)
        if copy.same:
            nod(request)
            return
        keep(copy)
    if copy.stamp == request.has:
        nod(request)
    else:
        hand(request, copy)

while is_open():
    wait()
    for sheet in boys_back():
        keep(sheet)
    serve(take())

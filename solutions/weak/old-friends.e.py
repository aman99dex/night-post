# At each change, brings the whole shelf up to date at once.
steps = []       # steps[i] turns form i + 1 into form i + 2
latest = 1
new_since = {1: 0}   # when a form stopped being the newest, or was last used
kept = {1}

def newer(fields, form):
    out = dict(fields)
    for c in steps[form - 1:]:
        if c.what == 'add':
            out[c.field] = c.value
        elif c.what == 'drop':
            out.pop(c.field, None)
        elif c.what == 'rename':
            out[c.becomes] = out.pop(c.field)
        else:
            out[c.field] = out[c.field] * c.times
    return out

def older(fields, form):
    out = dict(fields)
    for c in reversed(steps[form - 1:]):
        if c.what == 'add':
            del out[c.field]
        elif c.what == 'drop':
            out[c.field] = c.value
        elif c.what == 'rename':
            out[c.field] = out.pop(c.becomes)
        else:
            out[c.field] = out[c.field] // c.times
    return out

form_of = {}     # parcel -> the form in which it lies on the shelf

def learn(change):
    global latest
    new_since[latest] = clock()
    steps.append(change)
    latest = change.form
    kept.add(latest)
    for parcel in range(PARCELS):
        fields = load(parcel)
        save(parcel, newer(fields, latest - 1))
        form_of[parcel] = latest

def tidy():
    for form in list(kept):
        if form != latest and clock() - new_since[form] > RARELY:
            retire(form)
            kept.discard(form)

def answer(visit):
    form = visit.form
    new_since[form] = clock()
    fields = load(visit.parcel)
    was = form_of.get(visit.parcel, 1)
    if was != latest:
        fields = newer(fields, was)
    if visit.kind == 'write':
        # Only what the machine really changed may touch the shelf.
        before = newer(older(fields, form), form)
        after = newer(visit.fields, form)
        for name, value in after.items():
            if value != before[name]:
                fields[name] = value
        save(visit.parcel, fields)
        form_of[visit.parcel] = latest
    give(visit, older(fields, form), latest if form < latest else None)

while is_open():
    wait()
    visit = take()
    if visit.kind == 'change':
        learn(visit)
        tidy()
    else:
        answer(visit)

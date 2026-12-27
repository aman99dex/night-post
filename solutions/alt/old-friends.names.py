# Gives every meaning its own number, and remembers in which units each value was written.
# names[f]: out name -> (id, scale) ; id None => constant
first = load(0)
forms = {1: {n: (n, 1) for n in first}}
defaults = {}
dropped = {}
newest = 1
alive = {1: 0}   # form -> last tick seen or promised
fresh = 0

def value(stored, fid, scale):
    if fid in dropped:
        return dropped[fid]
    if fid not in stored:
        return defaults[fid]
    v, s = stored[fid]
    if s == scale:
        return v
    return v * scale // s

def read(parcel):
    d = load(parcel)
    if '#' in d:
        return {k[1:]: (d[k], d['s' + k[1:]]) for k in d if k[0] == 'v'}
    return {n: (d[n], 1) for n in d}

def change(v):
    global newest, fresh
    now = dict(forms[newest])
    if v.what == 'add':
        fresh += 1
        fid = f'new{fresh}'
        now[v.field] = (fid, 1)
        defaults[fid] = v.value
    elif v.what == 'drop':
        fid, s = now.pop(v.field)
        dropped[fid] = v.value
    elif v.what == 'rename':
        now[v.becomes] = now.pop(v.field)
    else:
        fid, s = now[v.field]
        now[v.field] = (fid, s * v.times)
    newest = v.form
    forms[newest] = now
    alive[newest] = clock()

while is_open():
    wait()
    v = take()
    if v.kind == 'change':
        change(v)
        continue
    form = forms[v.form]
    stored = read(v.parcel)
    if v.kind == 'write':
        for name, new in v.fields.items():
            fid, s = form[name]
            if value(stored, fid, s) != new:
                stored[fid] = (new, s)
        flat = {'#': 1}
        for k, (x, s) in stored.items():
            flat['v' + k] = x
            flat['s' + k] = s
        save(v.parcel, flat)
    out = {n: value(stored, *form[n]) for n in form}
    alive[v.form] = clock()
    if v.form != newest:
        give(v, out, newest)
        alive[newest] = clock()
    else:
        give(v, out)
    for f in list(alive):
        if f != newest and clock() - alive[f] > RARELY:
            retire(f)
            del alive[f]

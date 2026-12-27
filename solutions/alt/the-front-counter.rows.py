# A row of waiting tables for each house, and at most four lines to one house.
from collections import deque, defaultdict
hits = defaultdict(deque)
receipts = {}
pages = {}          # name -> (tag, text)
plates = {}         # ask.id -> dict (open tables)
busy = defaultdict(int)
queue = defaultdict(deque)
CAP = 4
used = 0            # pieces on desk
mine = {}           # story id -> pieces on desk
stories = deque()   # stories wanting to give a piece

def allowed(ask):
    q = hits[ask.who]
    t = now()
    while q and q[0] <= t - SPAN:
        q.popleft()
    if len(q) >= LIMIT:
        refuse(ask, q[0] + SPAN - t + 1)
        return False
    q.append(t)
    return True

def page(ask):
    tag = page_tag(ask.name)
    if ask.tag == tag:
        same(ask)
        return
    c = pages.get(ask.name)
    if c is None or c[0] != tag:
        c = pages[ask.name] = (tag, read_page(ask.name))
    answer(ask, c[1])

def order(ask):
    if ask.seal != seal_of(f"{ask.who}|{ask.key}|{ask.text}"):
        refuse(ask, SPAN)
        return
    k = (ask.who, ask.key)
    if k not in receipts:
        receipts[k] = place_order(ask)
    answer(ask, receipts[k])

def lines():
    for house, q in queue.items():
        while q and busy[house] < CAP:
            ask = q[0]
            if ask.id in plates:
                if call_house(ask, house) is False:
                    return
                busy[house] += 1
            q.popleft()

def tell():
    global used
    for _ in range(len(stories)):
        if used >= DESK:
            return
        ask = stories.popleft()
        if give_piece(ask) is False:
            mine.pop(ask.id, None)
            continue
        used += 1
        mine[ask.id] = mine.get(ask.id, 0) + 1
        if mine[ask.id] < 2:
            stories.append(ask)

while is_open():
    e = next_event()
    ask = e.ask
    if e.kind == "ask":
        if not allowed(ask):
            continue
        if ask.kind == "page":
            page(ask)
        elif ask.kind == "order":
            order(ask)
        elif ask.kind == "table":
            plates[ask.id] = {}
            for h in ask.needs:
                queue[h].append(ask)
        else:
            stories.append(ask)
    elif e.kind == "part":
        busy[e.house] -= 1
        if ask.id in plates:
            plates[ask.id][e.house] = e.value
            if len(plates[ask.id]) == len(ask.needs):
                answer(ask, plates.pop(ask.id))
    elif e.kind == "ready":
        used -= 1
        if ask.id in mine:
            mine[ask.id] -= 1
            stories.append(ask)
    else:
        if ask.id in plates:
            p = plates.pop(ask.id)
            answer(ask, {h: p.get(h) for h in ask.needs})
    lines()
    tell()

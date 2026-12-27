recent = {}     # person: the (asks left, when we looked)
pages = {}      # name: (tag, text)
receipts = {}   # key: receipt
plates = {}     # ask.id: the parts so far
missing = {}    # ask.id: how many houses still have to answer
lines = {}      # house: how many lines are open

def allowed(ask):
    left, last = recent.get(ask.who, (LIMIT, now()))
    left = min(LIMIT, left + (now() - last) * LIMIT / SPAN)
    if left < 1:
        recent[ask.who] = (left, now())
        refuse(ask, (1 - left) * SPAN / LIMIT + 1)
        return False
    recent[ask.who] = (left - 1, now())
    return True

def page(ask):
    tag = page_tag(ask.name)
    if ask.tag == tag:
        return same(ask)
    if ask.name not in pages or pages[ask.name][0] != tag:
        pages[ask.name] = (tag, read_page(ask.name))
    answer(ask, pages[ask.name][1])

def order(ask):
    if ask.seal != seal_of(f"{ask.who}|{ask.key}|{ask.text}"):
        return refuse(ask, SPAN)
    if ask.key not in receipts:
        receipts[ask.key] = place_order(ask)
    answer(ask, receipts[ask.key])

def table(ask):
    plates[ask.id] = {house: None for house in ask.needs}
    missing[ask.id] = 0
    for house in ask.needs:
        if lines.get(house, 0) < 4 and call_house(ask, house):
            lines[house] = lines.get(house, 0) + 1
            missing[ask.id] += 1
    if missing[ask.id] == 0:
        serve(ask)

def part(event):
    ask = event.ask
    lines[event.house] -= 1
    if ask.id in plates:
        plates[ask.id][event.house] = event.value
        missing[ask.id] -= 1
        if missing[ask.id] == 0:
            serve(ask)

def serve(ask):
    if ask.id in plates:
        answer(ask, plates.pop(ask.id))

kinds = {"page": page, "order": order, "table": table, "story": give_piece}
while is_open():
    event = next_event()
    if event.kind == "ask":
        if allowed(event.ask):
            kinds[event.ask.kind](event.ask)
    elif event.kind == "part":
        part(event)
    elif event.kind == "ready":
        give_piece(event.ask)
    else:
        serve(event.ask)

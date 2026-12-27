from collections import deque

recent = {}     # person: the times of the last asks
pages = {}      # name: (tag, text)
receipts = {}   # key: receipt
plates = {}     # ask.id: the parts so far
missing = {}    # ask.id: how many houses still have to answer
lines = {}      # house: how many lines are open

def allowed(ask):
    times = recent.setdefault(ask.who, deque())
    while times and times[0] <= now() - SPAN:
        times.popleft()
    if len(times) >= LIMIT:
        refuse(ask, times[0] + SPAN - now() + 1)
        return False
    times.append(now())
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

def story(ask):
    while give_piece(ask):
        pass

kinds = {"page": page, "order": order, "table": table, "story": story}
while is_open():
    event = next_event()
    if event.kind == "ask":
        if allowed(event.ask):
            kinds[event.ask.kind](event.ask)
    elif event.kind == "part":
        part(event)
    elif event.kind == "ready":
        pass
    else:
        serve(event.ask)

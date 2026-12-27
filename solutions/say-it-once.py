from collections import deque
# A note: (key, what, person, alarm)
alarms, news = deque(), deque()
unsure = set()          # these may have been sent just before the lightning
quiet_until = 0         # the wire is left alone until then

def put(note):
    (alarms if note[3] else news).append(note)

for note in book.open():
    put(note)
    unsure.add(note[0])

def tell(note):
    global quiet_until
    key, what, person, alarm = note
    if key in unsure and (wire.heard(key) or rider.heard(key)):
        book.close(key)
        return
    if clock() < quiet_until:
        if alarm:
            rider.send(what, person, key)
            book.close(key)
        else:
            news.appendleft(note)
            wait(quiet_until - clock())
        return
    try:
        wire.send(what, person, key)
        book.close(key)
    except TimeoutError:
        quiet_until = clock() + 20000
        unsure.add(key)
        (alarms if alarm else news).appendleft(note)

while is_open():
    report = next_report()
    if report:
        notes = [(f'{report.what}/{p}', report.what, p, report.alarm) for p in report.people]
        for note in book.enter(report, notes):
            put(note)
    elif alarms:
        tell(alarms.popleft())
    elif news:
        tell(news.popleft())
    else:
        wait()

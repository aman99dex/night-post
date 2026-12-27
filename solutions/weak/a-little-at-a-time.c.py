# Reads a page of 200 beats from every roll, sorts the page, hands it over, reads the next page.
def late_beats(rolls):
    last = {roll.name: None for roll in rolls}
    while True:
        page = []
        for roll in rolls:
            for _ in range(200):
                now = roll.read()
                if now is None:
                    break
                before = last[roll.name]
                if before is not None and now - before > roll.beat:
                    page.append((now, roll.name))
                last[roll.name] = now
        if not page:
            return
        page.sort()
        yield from page

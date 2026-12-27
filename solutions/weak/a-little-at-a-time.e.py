# Small pages of 20 beats fit on the bench, but the next page often begins before the last one ended.
def late_beats(rolls):
    last = {roll.name: None for roll in rolls}
    while True:
        page = []
        for roll in rolls:
            for _ in range(20):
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

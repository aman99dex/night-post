# Looks through the basket when it brings the news, and throws old pieces away.
last = {r.name: clock() for r in READERS}
gone = set()

while is_open():
    news = next_news(200)
    if news is not None:
        for r in READERS:
            if r.name not in gone and news.kind in r.wants:
                if r.deal == 'newest':
                    for old in basket(r):
                        if old.balloon == news.balloon and old.kind == news.kind:
                            throw_away(r, old)
                put(r, news)
    for r in READERS:
        if r.name in gone:
            continue
        n = hands(r)
        if n == 0:
            if clock() - last[r.name] >= AWAY + 500:
                cut(r)
                gone.add(r.name)
            continue
        last[r.name] = clock()
        for old in basket(r)[:n]:
            hand(r, old)

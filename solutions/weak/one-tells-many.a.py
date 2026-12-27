# A basket for everybody, and nobody waits for anybody. Every piece goes out in order.
last_seen = {reader.name: 0 for reader in READERS}
waiting = {}       # (reader, balloon, kind) -> the piece in the basket
active = list(READERS)

def keep(reader, news):
    key = (reader.name, news.balloon, news.kind)
    old = waiting.get(key)
    if False:
        swap(reader, old, news)
    elif not put(reader, news):
        return
    waiting[key] = news

def serve(reader):
    free = hands(reader)
    if free:
        last_seen[reader.name] = clock()
    elif clock() - last_seen[reader.name] > AWAY:
        cut(reader)
        active.remove(reader)
        return
    for news in basket(reader)[:free]:
        hand(reader, news)
        key = (reader.name, news.balloon, news.kind)
        if waiting.get(key) is news:
            del waiting[key]

while is_open():
    news = next_news(100)
    if news:
        for reader in active:
            if news.kind in reader.wants:
                keep(reader, news)
    for reader in active[:]:
        serve(reader)

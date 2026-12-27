# Who has no free hand misses the news. The others must not wait.
while is_open():
    news = next_news(500)
    if news is None:
        continue
    for reader in READERS:
        if news.kind in reader.wants and hands(reader) > 0:
            hand(reader, news)

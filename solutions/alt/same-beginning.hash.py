# Names every beginning by all of its pages, as vLLM does with a chained hash, and keeps a dict in order of use as the LRU list.
cache = {}   # the whole beginning -> note

while is_open():
    wait()
    letter = take()
    keys = []
    h = ''
    for page in letter.pages:
        h += '-' + page     # strings are free here. A real server hashes (h, page)
        keys.append(h)
    note, hit = 0, 0
    for k in keys:
        if k not in cache:
            break
        note = cache[k]
        hit += 1
    for k in reversed(keys[:hit]):
        cache[k] = cache.pop(k)
    while free() < len(keys) - hit:
        drop(cache.pop(next(iter(cache))))
    new = read(letter, note)
    for k, n in reversed(list(zip(keys[hit:], new))):
        cache[k] = n
    for k in reversed(keys[:hit]):
        cache[k] = cache.pop(k)

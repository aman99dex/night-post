import heapq, math

fresh = {}      # word -> [(id, times, length)], not bound yet
waiting = 0     # letters in fresh

while is_open():
    visit = next_visit()
    if visit.kind == 'letter':
        times = {}
        for word in visit.words:
            times[word] = times.get(word, 0) + 1
        for word, n in times.items():
            fresh.setdefault(word, []).append((visit.id, n, len(visit.words)))
        waiting += 1
        if waiting >= 10:
            bind(fresh)
            fresh = {}
            waiting = 0
            if len(books()) > 10:
                sew(sorted(books(), key=lambda b: b.size)[:6])
        continue
    score = {}
    for word in visit.words:
        hits = list(fresh.get(word, []))
        for book in books():
            hits += look(book, word)
        rare = math.log(1 + (visit.letters - len(hits) + 0.5) / (len(hits) + 0.5))
        for id, n, length in hits:
            part = n                  # how often the words are in it
            score[id] = score.get(id, 0) + part
    answer(visit, heapq.nlargest(3, score, key=score.get))

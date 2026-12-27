# Keeps every note in its own memory and never uses the boxes.
import heapq
pages = {}

while is_open():
    wait()
    item = take()
    if item.kind == 'note':
        w = item.writer
        if w in pages:
            pages[w].insert(0, item.note)
            pages[w] = pages[w][:10]
    else:
        h = []
        fs = follows(item.reader)
        for w in fs:
            if w not in pages:
                pages[w] = page(w)
            p = pages[w]
            if p:
                x = p[0]
                h.append((-x.id, 0, w, x))
        heapq.heapify(h)
        out = []
        while h and len(out) < 10:
            _, i, w, x = heapq.heappop(h)
            out.append(x)
            p = pages[w]
            if i + 1 < len(p):
                heapq.heappush(h, (-p[i+1].id, i+1, w, p[i+1]))
        reply(item, out)

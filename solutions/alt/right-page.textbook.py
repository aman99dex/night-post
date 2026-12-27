# RAG from memory: chunks by heading with the path in front, hybrid search with rank fusion, rerank, threshold.
def chunks(page):
    heading, body = None, []
    for line in page.lines:
        if line.startswith("#"):
            if body:
                yield f"{page.title} > {heading}\n" + "\n".join(body)
            heading, body = line.strip("# "), []
        else:
            body.append(line)
    if body:
        yield f"{page.title} > {heading}\n" + "\n".join(body)

for page in PAGES:
    for text in chunks(page):
        shelve(text)

THRESHOLD = 0.67    # chosen after printing the scores of some letters

def candidates(query, k=8):
    points = {}
    for results in (by_words(query, 10), by_meaning(query, 10)):
        for rank, passage in enumerate(results):
            points[passage] = points.get(passage, 0) + 1 / (60 + rank)
    return sorted(points, key=points.get, reverse=True)[:k]

while is_open():
    wait()
    letter = take()
    scored = [(compare(letter, p), i, p) for i, p in enumerate(candidates(letter.text))]
    score, _, passage = max(scored)
    if score >= THRESHOLD:
        answer(letter, passage)
    else:
        say_unknown(letter)

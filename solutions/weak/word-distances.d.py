# Counts how often two words stand in one line, once for the whole book.
together = {}
for line in LINES:
    for word in line:
        if word in OFFICIAL:
            for other in line:
                if other != word:
                    mine = together.setdefault(other, {})
                    mine[word] = mine.get(word, 0) + 1

while is_open():
    wait()
    question = take()
    counts = together.get(question.word, {'rain': 1})
    answer(question, max(counts, key=counts.get))

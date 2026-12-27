# Once, before the first question: for every word, count the words that stand beside it.
company = {}
for line in LINES:
    for word in line:
        if word not in company:
            company[word] = {}
        mine = company[word]
        for other in line:
            if other != word:
                mine[other] = mine.get(other, 0) + 1

def length(counts):
    return sum(n * n for n in counts.values()) ** 0.5

sizes = {word: length(company[word]) for word in OFFICIAL}

def alike(word, official):
    # same direction, whatever the size
    a, b = company[word], company[official]
    both = sum(n * b.get(other, 0) for other, n in a.items())
    return both / (length(a) * sizes[official])

known = {}
while is_open():
    wait()
    question = take()
    word = question.word
    if word not in known:
        known[word] = max(OFFICIAL, key=lambda official: alike(word, official))
    answer(question, known[word])

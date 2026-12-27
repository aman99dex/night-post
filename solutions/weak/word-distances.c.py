# The right comparison, but it reads all the lines again for every question.
def company(word):
    counts = {}
    for line in LINES:
        if word in line:
            for other in line:
                if other != word:
                    counts[other] = counts.get(other, 0) + 1
    return counts

def length(counts):
    return sum(n * n for n in counts.values()) ** 0.5

books = {word: company(word) for word in OFFICIAL}

while is_open():
    wait()
    question = take()
    a = company(question.word)
    def alike(official):
        b = books[official]
        return sum(n * b.get(other, 0) for other, n in a.items()) / (length(a) * length(b))
    answer(question, max(OFFICIAL, key=alike))

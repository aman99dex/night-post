# Learn the joins the usual way, but cut each letter by taking the longest known piece that fits.
from collections import Counter
count = Counter()
for line in BOOK:
    for word in line.split():
        count[' ' + word] += 1
words = {w: tuple(marks(w)) for w in count}
piece = {}
for _ in range(JOINS):
    pairs = Counter()
    for w, ids in words.items():
        for i in range(len(ids) - 1):
            pairs[ids[i], ids[i + 1]] += count[w]
    if not pairs:
        break
    (a, b), _n = pairs.most_common(1)[0]
    new = join(a, b)
    piece[spell(new)] = new
    for w, ids in words.items():
        out = []
        for x in ids:
            if out and out[-1] == a and x == b:
                out[-1] = new
            else:
                out.append(x)
        words[w] = tuple(out)
longest = max(map(len, piece))
while is_open():
    wait()
    letter = take()
    text, out, i = letter.text, [], 0
    while i < len(text):
        for n in range(min(longest, len(text) - i), 1, -1):
            if text[i:i + n] in piece:
                out.append(piece[text[i:i + n]])
                i += n
                break
        else:
            out += marks(text[i])
            i += 1
    send(letter, out)

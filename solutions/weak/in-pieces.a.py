# Give the most common whole words a piece of their own. All other words go mark by mark.
from collections import Counter
often = Counter(' ' + word for line in BOOK for word in line.split())
piece = {}
left = JOINS
for word, n in often.most_common():
    m = marks(word)
    if len(m) - 1 > left:
        continue
    now = m[0]
    for x in m[1:]:
        now = join(now, x)
        left -= 1
    piece[word] = now
while is_open():
    wait()
    letter = take()
    out = []
    for i, word in enumerate(letter.text.split(' ')):
        word = ' ' + word if i else word
        out += [piece[word]] if word in piece else marks(word)
    send(letter, out)

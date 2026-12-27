# First say again what was said before: "copy 40 signs from 63 back".
# Then give the common pieces short codes and the rare ones long codes.
from heapq import heapify, heappop, heappush

BACK = 10    # marks for how far back a copy starts
LONG = 5     # marks for how long it is
LEAST = 4    # shorter copies are not worth it
END = 256
COPY = 257


def split(text):
    """Signs, and pairs (how far back, how many)."""
    pieces = []
    seen = {}
    i = 0
    while i < len(text):
        best = back = 0
        for start in seen.get(text[i:i + LEAST], [])[-4:]:
            n = 0
            while n < 31 + LEAST and i + n < len(text) and text[start + n] == text[i + n]:
                n += 1
            if n > best and i - start < 1 << BACK:
                best, back = n, i - start
        step = 1
        if best >= LEAST:
            pieces.append((back, best))
            step = best
        else:
            pieces.append(text[i])
        for j in range(i, i + step):
            seen.setdefault(text[j:j + LEAST], []).append(j)
        i += step
    return pieces


def lengths(counts):
    """Join the two rarest groups again and again. Every join makes
    the codes in them one mark longer."""
    heap = [(n, key, (key,)) for key, n in counts.items()]
    heapify(heap)
    size = {key: 0 for key in counts}
    while len(heap) > 1:
        a = heappop(heap)
        b = heappop(heap)
        for key in a[2] + b[2]:
            size[key] += 1
        heappush(heap, (a[0] + b[0], a[1], a[2] + b[2]))
    return size


def codes(size):
    """The lengths alone are enough to give everybody the same codes."""
    table = {}
    code = before = 0
    for n, key in sorted((n, key) for key, n in size.items()):
        code <<= n - before
        table[key] = f'{code:0{n}b}'
        code += 1
        before = n
    return table


def press(text):
    pieces = split(text)
    keys = [COPY if isinstance(p, tuple) else ord(p) for p in pieces] + [END]
    counts = {}
    for key in keys:
        counts[key] = counts.get(key, 0) + 1
    size = lengths(counts)
    table = codes(size)
    out = [f'{len(size):06b}']
    for key, n in size.items():
        out.append(f'{key:09b}{n:04b}')
    for piece, key in zip(pieces, keys):
        out.append(table[key])
        if key == COPY:
            out.append(f'{piece[0]:0{BACK}b}{piece[1] - LEAST:0{LONG}b}')
    out.append(table[END])
    return ''.join(out)


def unpress(marks):
    at = 0

    def number(n):
        nonlocal at
        at += n
        return int(marks[at - n:at], 2)

    size = {}
    for _ in range(number(6)):
        key = number(9)
        size[key] = number(4)
    names = {code: key for key, code in codes(size).items()}
    text = []
    while True:
        code = ''
        while code not in names:
            code += marks[at]
            at += 1
        key = names[code]
        if key == END:
            return ''.join(text)
        if key == COPY:
            back = number(BACK)
            for _ in range(number(LONG) + LEAST):
                text.append(text[-back])
        else:
            text.append(chr(key))

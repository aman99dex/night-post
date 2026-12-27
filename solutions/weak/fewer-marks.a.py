# Short codes for common signs, and nothing else.
from heapq import heapify, heappop, heappush

END = 256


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
    counts = {END: 1}
    for sign in text:
        counts[ord(sign)] = counts.get(ord(sign), 0) + 1
    size = lengths(counts)
    table = codes(size)
    out = [f'{len(size):06b}'] + [f'{key:09b}{n:04b}' for key, n in size.items()]
    return ''.join(out + [table[ord(sign)] for sign in text] + [table[END]])


def unpress(marks):
    size = {}
    at = 6
    for _ in range(int(marks[:6], 2)):
        size[int(marks[at:at + 9], 2)] = int(marks[at + 9:at + 13], 2)
        at += 13
    names = {code: key for key, code in codes(size).items()}
    text = []
    code = ''
    for i in range(at, len(marks)):
        code += marks[i]
        if code in names:
            if names[code] == END:
                break
            text.append(chr(names[code]))
            code = ''
    return ''.join(text)

# Copies for logs and tide tables, short codes for letters. The first mark says which.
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


def press_codes(text):
    counts = {END: 1}
    for sign in text:
        counts[ord(sign)] = counts.get(ord(sign), 0) + 1
    size = lengths(counts)
    table = codes(size)
    out = [f'{len(size):06b}'] + [f'{key:09b}{n:04b}' for key, n in size.items()]
    return ''.join(out + [table[ord(sign)] for sign in text] + [table[END]])


def unpress_codes(marks):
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

def press_copies(text):
    out = []
    i = 0
    while i < len(text):
        best, back = 0, 0
        for d in range(1, min(i, 255) + 1):
            n = 0
            while n < 31 and i + n < len(text) and text[i + n] == text[i + n - d]:
                n += 1
            if n > best:
                best, back = n, d
        if best >= 2:
            out.append(f'1{back:08b}{best:05b}')
            i += best
        else:
            out.append(f'0{ord(text[i]):07b}')
            i += 1
    return ''.join(out)

def unpress_copies(marks):
    text = []
    i = 0
    while i < len(marks):
        if marks[i] == '1':
            back = int(marks[i + 1:i + 9], 2)
            for _ in range(int(marks[i + 9:i + 14], 2)):
                text.append(text[-back])
            i += 14
        else:
            text.append(chr(int(marks[i + 1:i + 8], 2)))
            i += 8
    return ''.join(text)

def press(text):
    a = press_codes(text)
    b = press_copies(text)
    return '0' + a if len(a) < len(b) else '1' + b

def unpress(marks):
    return unpress_codes(marks[1:]) if marks[0] == '0' else unpress_copies(marks[1:])

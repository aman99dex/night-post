# A tree of nested pairs, sent as marks, a fixed window of 1,023 and the count of pieces in front.
import heapq

class Node:
    def __init__(self, n, key=None, left=None, right=None):
        self.n, self.key, self.left, self.right = n, key, left, right
    def __lt__(self, other):
        return self.n < other.n

def walk(node, code, table, out):
    if node.key is not None:
        table[node.key] = code or '0'
        out.append('1' + f'{node.key:09b}')
    else:
        out.append('0')
        walk(node.left, code + '0', table, out)
        walk(node.right, code + '1', table, out)

def cut(text):
    tokens, last, i = [], {}, 0
    while i < len(text):
        j = last.get(text[i:i + 3], -1)
        n = 0
        if j >= 0 and i - j < 1024:
            while n < 63 and i + n < len(text) and text[j + n] == text[i + n]:
                n += 1
        if n >= 5:
            tokens.append((256, f'{i - j:010b}{n:06b}'))
        else:
            n = 1
            tokens.append((ord(text[i]), ''))
        for k in range(i, i + n):
            last[text[k:k + 3]] = k
        i += n
    return tokens

def press(text):
    tokens = cut(text)
    counts = {}
    for key, _ in tokens:
        counts[key] = counts.get(key, 0) + 1
    heap = [Node(n, key) for key, n in counts.items()]
    heapq.heapify(heap)
    while len(heap) > 1:
        a, b = heapq.heappop(heap), heapq.heappop(heap)
        heapq.heappush(heap, Node(a.n + b.n, None, a, b))
    table, out = {}, [f'{len(tokens):012b}']
    walk(heap[0], '', table, out)
    for key, more in tokens:
        out.append(table[key] + more)
    return ''.join(out)

def unpress(marks):
    spot = 12
    def grow():
        nonlocal spot
        spot += 1
        if marks[spot - 1] == '1':
            spot += 9
            return Node(0, int(marks[spot - 9:spot], 2))
        left = grow()
        return Node(0, None, left, grow())
    root = grow()
    text = []
    for _ in range(int(marks[:12], 2)):
        node = root
        if node.key is not None:
            spot += 1
        while node.key is None:
            node = node.left if marks[spot] == '0' else node.right
            spot += 1
        if node.key == 256:
            back, n = int(marks[spot:spot + 10], 2), int(marks[spot + 10:spot + 16], 2)
            spot += 16
            for _ in range(n):
                text.append(text[-back])
        else:
            text.append(chr(node.key))
    return ''.join(text)

# An eighth mark makes every block even. A block that points at a place but is still even has two wrong marks: ask again.
def pack(report):
    bl = []
    for i in range(0, len(report), 4):
        a, b, c, d = report[i:i + 4]
        w = [a ^ b ^ d, a ^ c ^ d, a, b ^ c ^ d, b, c, d]
        bl.append(w + [sum(w) % 2])
    return [w[i] for i in range(8) for w in bl]

def unpack(marks):
    n = len(marks) // 8
    out = []
    for i in range(n):
        w = marks[i::n]
        s = 0
        for p in range(7):
            if w[p]:
                s ^= p + 1
        odd = sum(w) % 2
        if s and not odd:
            return None
        if s:
            w[s - 1] ^= 1
        out += [w[2], w[4], w[5], w[6]]
    return out

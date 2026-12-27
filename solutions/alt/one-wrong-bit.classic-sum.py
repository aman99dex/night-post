# The table of seven from the textbook with two sums for a check (Fletcher), 16 marks.
def check(report):
    a = b = 0
    for i in range(0, BITS, 8):
        n = 0
        for bit in report[i:i + 8]:
            n = n * 2 + bit
        a = (a + n) % 255
        b = (b + a) % 255
    n = a * 256 + b
    return [(n >> k) & 1 for k in range(16)]

def pack(report):
    data = report + check(report)
    rows = []
    for i in range(0, len(data), 4):
        d1, d2, d3, d4 = data[i:i + 4]
        rows.append([d1 ^ d2 ^ d4, d1 ^ d3 ^ d4, d1, d2 ^ d3 ^ d4, d2, d3, d4])
    return [row[c] for c in range(7) for row in rows]

def unpack(marks):
    n = len(marks) // 7
    data = []
    for i in range(n):
        r = [marks[i + c * n] for c in range(7)]
        s1 = r[0] ^ r[2] ^ r[4] ^ r[6]
        s2 = r[1] ^ r[2] ^ r[5] ^ r[6]
        s3 = r[3] ^ r[4] ^ r[5] ^ r[6]
        pos = s1 + 2 * s2 + 4 * s3
        if pos:
            r[pos - 1] ^= 1
        data += [r[2], r[4], r[5], r[6]]
    report = data[:BITS]
    if check(report) == data[BITS:]:
        return report
    return None

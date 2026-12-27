# Blocks of 15 with 11 marks of the report, and a longer check (CRC-16).
CHECKS = [1, 2, 4, 8]
FREE = [i for i in range(1, 16) if i not in CHECKS]

def crc(bits):
    r = 0xFFFF
    for b in bits:
        top = (r >> 15) ^ b
        r = (r << 1) & 0xFFFF
        if top:
            r ^= 0x1021
    return [(r >> i) & 1 for i in range(16)]

def pack(report):
    bits = report + crc(report)
    while len(bits) % 11:
        bits.append(0)
    blocks = []
    for i in range(0, len(bits), 11):
        block = [0] * 16
        for p, b in zip(FREE, bits[i:i + 11]):
            block[p] = b
        for c in CHECKS:
            block[c] = sum(block[p] for p in range(1, 16) if p & c and p != c) % 2
        blocks.append(block[1:])
    out = []
    for i in range(15):
        for block in blocks:
            out.append(block[i])
    return out

def unpack(marks):
    n = len(marks) // 15
    bits = []
    for b in range(n):
        block = [0] + [marks[b + i * n] for i in range(15)]
        bad = 0
        for c in CHECKS:
            if sum(block[p] for p in range(1, 16) if p & c) % 2:
                bad += c
        if bad:
            block[bad] = 1 - block[bad]
        bits.extend(block[p] for p in FREE)
    report = bits[:BITS]
    return report if crc(report) == bits[BITS:BITS + 16] else None

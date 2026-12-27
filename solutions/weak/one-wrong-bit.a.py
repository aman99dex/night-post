# Repairs and checks, but the blocks go out one after the other.
def seal(bits):
    """The remainder when the bits are divided by 100000111, without carrying."""
    rest = 0
    for bit in bits + [0] * 8:
        rest = rest << 1 | bit
        if rest & 256:
            rest ^= 0b100000111
    return [rest >> i & 1 for i in range(7, -1, -1)]


def wrong_place(block):
    """Places are counted from 1. The places of all ones together give 0,
    or the place of the one mark that is wrong."""
    place = 0
    for i, bit in enumerate(block, 1):
        if bit:
            place ^= i
    return place


def pack(report):
    bits = report + seal(report)
    blocks = []
    for i in range(0, len(bits), 4):
        a, b, c, d = bits[i:i + 4]
        block = [0, 0, a, 0, b, c, d]
        fix = wrong_place(block)
        for check in (1, 2, 4):
            if fix & check:
                block[check - 1] = 1
        blocks.append(block)
    return [bit for block in blocks for bit in block]


def unpack(marks):
    many = len(marks) // 7
    bits = []
    for b in range(many):
        block = marks[b * 7:b * 7 + 7]
        place = wrong_place(block)
        if place:
            block[place - 1] ^= 1
        bits += [block[2], block[4], block[5], block[6]]
    report = bits[:BITS]
    if seal(report) != bits[BITS:]:
        return None
    return report

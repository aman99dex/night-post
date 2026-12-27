# A good check, and it asks again until a report comes through whole.
def seal(bits):
    """The remainder when the bits are divided by 100000111, without carrying."""
    rest = 0
    for bit in bits + [0] * 8:
        rest = rest << 1 | bit
        if rest & 256:
            rest ^= 0b100000111
    return [rest >> i & 1 for i in range(7, -1, -1)]


def pack(report):
    return report + seal(report)

def unpack(marks):
    report = marks[:BITS]
    return report if seal(report) == marks[BITS:] else None

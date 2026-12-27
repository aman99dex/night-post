# Two copies, each with its own check. One of them will be whole.
def seal(bits):
    """The remainder when the bits are divided by 100000111, without carrying."""
    rest = 0
    for bit in bits + [0] * 8:
        rest = rest << 1 | bit
        if rest & 256:
            rest ^= 0b100000111
    return [rest >> i & 1 for i in range(7, -1, -1)]


def pack(report):
    return (report + seal(report)) * 2

def unpack(marks):
    half = len(marks) // 2
    for copy in (marks[:half], marks[half:]):
        if seal(copy[:BITS]) == copy[BITS:]:
            return copy[:BITS]
    return None

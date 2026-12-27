# Find the two START words, divide what is between them into equal marks,
# compare each mark with the light around it, unweave, repair, prove, read.
from itertools import accumulate

BODY = 126
BLOCKS = 18


def likeness(smooth, at):
    """How much the light from this look on resembles START."""
    total = 0
    for mark in START:
        total += smooth[at] if mark else -smooth[at]
        at += LOOKS
    return total


def repair(block):
    place = 0
    for i, bit in enumerate(block, 1):
        if bit:
            place ^= i
    if place:
        block[place - 1] ^= 1
    return [block[2], block[4], block[5], block[6]]


def spell(bits):
    text = code = ''
    for bit in bits:
        code += str(bit)
        if code in CODE:
            if CODE[code] == '.':
                return text
            text += CODE[code]
            code = ''
    return None


def read_roll(roll):
    sums = list(accumulate(roll, initial=0))

    def mean(a, b):
        a, b = max(0, round(a)), min(len(roll), round(b))
        return (sums[b] - sums[a]) / (b - a)

    smooth = [(sums[i + LOOKS] - sums[i]) / LOOKS for i in range(len(roll) - LOOKS)]
    first = max(range(160), key=lambda at: likeness(smooth, at))
    expect = first + (len(START) + BODY) * LOOKS
    last = max(range(expect - 40, expect + 41), key=lambda at: likeness(smooth, at))
    step = (last - first) / (len(START) + BODY)

    marks = []
    for n in range(len(START), len(START) + BODY):
        at = first + n * step
        marks.append(1 if mean(at, at + step) > mean(at - 80, at + 88) else 0)
    show(marks)

    bits = []
    for b in range(BLOCKS):
        bits += repair(marks[b::BLOCKS])
    if seal(bits[:60]) != bits[60:]:
        return None
    return spell(bits[:60])

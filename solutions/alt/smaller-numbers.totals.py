# The whole exam for all three, once per kind. The smallest that scores within 5 points of the full one.
size = {}

def score(kind, bits):
    right = 0
    for q in exam(kind):
        right += try_out(q, bits)
    return right / 60

while is_open():
    wait()
    letter = take()
    kind = letter.kind
    if kind not in size:
        full = score(kind, 16)
        size[kind] = 16
        for bits in (4, 8):
            if score(kind, bits) >= full - 0.05:
                size[kind] = bits
                break
    answer(letter, size[kind])

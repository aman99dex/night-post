# A good exam, but it wants 19 of 20 right answers from every size
size = {}

def choose(kind):
    for bits in [4, 8]:
        wrong = 0
        for question in exam(kind)[:40]:
            if not try_out(question, bits):
                wrong += 1
        if wrong <= 2:
            return bits
    return 16

while is_open():
    wait()
    letter = take()
    if letter.kind not in size:
        size[letter.kind] = choose(letter.kind)
    answer(letter, size[letter.kind])

# Never makes people wait for an exam: full numbers first, and exam questions only while the tray is nearly empty.
asked, worse, size = {}, {}, {}
NEED = 30

def study(kind):
    # one more question for the smallest copy that is still in the race
    for bits in (4, 8):
        key = (kind, bits)
        n, bad = asked.get(key, 0), worse.get(key, 0)
        if bad > 1:
            continue
        if n >= NEED:
            size[kind] = bits
            return True
        q = exam(kind)[n]
        asked[key] = n + 1
        if not try_out(q, bits) and try_out(q, 16):
            worse[key] = bad + 1
        return False
    size[kind] = 16
    return True

while is_open():
    wait()
    letter = take()
    answer(letter, size.get(letter.kind, 16))
    if letter.kind not in size:
        while letter.kind not in size and waiting() < 8:
            study(letter.kind)

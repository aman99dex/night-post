# Five questions should be enough
QUESTIONS = 5
ALLOWED = 0
size = {}   # kind -> the smallest numbers that passed

def good_enough(kind, bits):
    # Count only the mistakes that the full numbers do not make on the same question
    worse = 0
    for question in exam(kind)[:QUESTIONS]:
        if not try_out(question, bits) and try_out(question, 16):
            worse += 1
            if worse > ALLOWED:
                return False
    return True

def choose(kind):
    for bits in [4, 8]:
        if good_enough(kind, bits):
            return bits
    return 16

while is_open():
    wait()
    letter = take()
    if letter.kind not in size:
        size[letter.kind] = choose(letter.kind)
    answer(letter, size[letter.kind])

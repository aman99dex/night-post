# No second START. After each mark it looks a little earlier and later, and moves with the light.
def read_roll(roll):
    n = len(roll)
    def avg(a, b):
        a, b = max(0, min(a, n - 1)), max(1, min(b, n))
        return sum(roll[a:b]) / max(1, b - a)
    soft = [avg(i, i + 8) for i in range(n)]
    def score(at):
        return sum(soft[at + 8 * k] * (1 if m else -1) for k, m in enumerate(START))
    first = max(range(165), key=score)
    at = first + 128.0
    speed = 8.0
    marks = []
    for k in range(126):
        i = min(n - 1, round(at))
        mid = avg(i - 72, i + 80)
        marks.append(1 if soft[i] > mid else 0)
        sign = 1 if marks[-1] else -1
        early = (soft[max(0, i - 2)] - mid) * sign
        late = (soft[min(n - 1, i + 2)] - mid) * sign
        push = max(-1, min(1, (late - early) / 30))
        speed += push * 0.01
        at += speed + push * 0.35
    show(marks)
    bits = []
    for b in range(18):
        block = marks[b::18]
        wrong = 0
        for i, m in enumerate(block, 1):
            wrong ^= i * m
        if wrong:
            block[wrong - 1] ^= 1
        bits += block[2:3] + block[4:]
    if bits[60:] != seal(bits[:60]):
        return None
    out, code = [], ''
    for b in bits:
        code += str(b)
        if code in CODE:
            if CODE[code] == '.':
                return ''.join(out)
            out.append(CODE[code])
            code = ''

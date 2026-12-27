# Remove the slow light first. Find START, then try clocks until the seal fits.
def read_roll(roll):
    n = len(roll)
    total = [0]
    for x in roll:
        total.append(total[-1] + x)
    flat = []
    for i in range(n):
        lo, hi = max(0, i - 80), min(n, i + 81)
        flat.append(roll[i] - (total[hi] - total[lo]) / (hi - lo))
    acc = [0]
    for x in flat:
        acc.append(acc[-1] + x)

    best, start = -1e9, 0
    for at in range(0, 170):
        score = 0
        for k in range(16):
            part = acc[at + 8 * k + 8] - acc[at + 8 * k]
            score += part if START[k] else -part
        if score > best:
            best, start = score, at

    shown = False
    for tenth in [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8]:
        step = 8 + tenth / 50
        marks = []
        for k in range(8, 8 + 126):
            a = round(start + 64 + k * step)
            b = round(start + 64 + (k + 1) * step)
            a, b = min(a, n - 1), min(b, n)
            marks.append(1 if acc[b] > acc[a] else 0)
        if not shown:
            show(marks)
            shown = True
        bits = []
        for c in range(18):
            block = marks[c::18]
            s = 0
            for i in range(7):
                if block[i]:
                    s ^= i + 1
            if s:
                block[s - 1] = 1 - block[s - 1]
            bits += [block[2], block[4], block[5], block[6]]
        if seal(bits[:60]) == bits[60:72]:
            show(marks)
            text, code = '', ''
            for b in bits[:60]:
                code += '1' if b else '0'
                if code in CODE:
                    if CODE[code] == '.':
                        return text
                    text += CODE[code]
                    code = ''
    return None

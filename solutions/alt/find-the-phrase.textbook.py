# KMP from memory: the lps list, then i and j over a wall that was read once.
def build_lps(p):
    lps = [0] * len(p)
    length, i = 0, 1
    while i < len(p):
        if p[i] == p[length]:
            length += 1
            lps[i] = length
            i += 1
        elif length:
            length = lps[length - 1]
        else:
            i += 1
    return lps

def search(text, p):
    lps = build_lps(p)
    count = i = j = 0
    while i < len(text):
        if text[i] == p[j]:
            i += 1
            j += 1
            if j == len(p):
                count += 1
                j = lps[j - 1]
        elif j:
            j = lps[j - 1]
        else:
            i += 1
    return count

while is_open():
    wait()
    letter = take()
    text = [look(letter, h) for h in range(letter.height)]
    answer(letter, search(text, letter.phrase))

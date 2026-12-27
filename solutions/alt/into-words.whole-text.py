def scan(src):
    out = []
    i, line, start = 0, 1, 0
    n = len(src)
    while i < n:
        c = src[i]
        if c == '\n':
            line += 1
            i += 1
            start = i
            continue
        if c.isspace():
            i += 1
            continue
        if c == '#':
            while i < n and src[i] != '\n':
                i += 1
            continue
        j = i + 1
        kind = 'bad'
        if c.isdigit():
            kind = 'number'
            while j < n and src[j].isdigit():
                j += 1
            if j + 1 < n and src[j] == '.' and src[j + 1].isdigit():
                j += 1
                while j < n and src[j].isdigit():
                    j += 1
        elif c.isalpha():
            while j < n and (src[j].isalnum() or src[j] == '_'):
                j += 1
            kind = 'word' if src[i:j] in WORDS else 'name'
        elif c == '"':
            k = j
            while k < n and src[k] not in '"\n':
                k += 1
            if k < n and src[k] == '"':
                kind = 'text'
                j = k + 1
        else:
            for size in (3, 2, 1):
                if src[i:i + size] in MARKS and i + size <= n:
                    kind = 'mark'
                    j = i + size
                    break
        out.append((kind, src[i:j], line, i - start + 1))
        i = j
    return out

while is_open():
    wait()
    note = take()
    hand_in(note, scan(note.text))

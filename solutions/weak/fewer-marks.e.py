# Copies of what was said before, and plain signs.
def press_copies(text):
    out = []
    i = 0
    while i < len(text):
        best, back = 0, 0
        for d in range(1, min(i, 255) + 1):
            n = 0
            while n < 31 and i + n < len(text) and text[i + n] == text[i + n - d]:
                n += 1
            if n > best:
                best, back = n, d
        if best >= 2:
            out.append(f'1{back:08b}{best:05b}')
            i += best
        else:
            out.append(f'0{ord(text[i]):07b}')
            i += 1
    return ''.join(out)

def unpress_copies(marks):
    text = []
    i = 0
    while i < len(marks):
        if marks[i] == '1':
            back = int(marks[i + 1:i + 9], 2)
            for _ in range(int(marks[i + 9:i + 14], 2)):
                text.append(text[-back])
            i += 14
        else:
            text.append(chr(int(marks[i + 1:i + 8], 2)))
            i += 8
    return ''.join(text)

press = press_copies
unpress = unpress_copies

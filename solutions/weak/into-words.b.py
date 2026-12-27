# Right, but it copies the rest of the note after every piece.
def cut(text):
    pieces = []
    line = place = 1
    while text:
        c = text[0]
        size = 1
        kind = 'bad'
        if c in ' \n#':
            if c == '#':
                size = text.find('\n') if '\n' in text else len(text)
            text = text[size:]
            place += size
            if c == '\n':
                line += 1
                place = 1
            continue
        if c.isdigit():
            kind = 'number'
            while text[size:size + 1].isdigit():
                size += 1
            if text[size:size + 1] == '.' and text[size + 1:size + 2].isdigit():
                size += 2
                while text[size:size + 1].isdigit():
                    size += 1
        elif c.isalpha():
            while text[size:size + 1].isalnum() or text[size:size + 1] == '_':
                size += 1
            kind = 'word' if text[:size] in WORDS else 'name'
        elif c == '"' and '"' in text[1:80].split('\n')[0]:
            kind = 'text'
            size = text.find('"', 1) + 1
        else:
            for n in (3, 2, 1):
                if text[:n] in MARKS:
                    kind = 'mark'
                    size = n
                    break
        pieces.append((kind, text[:size], line, place))
        text = text[size:]
        place += size
    return pieces

while is_open():
    wait()
    note = take()
    hand_in(note, cut(note.text))

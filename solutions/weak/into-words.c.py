# A mark grows as long as it is still a mark. It never finds ... or =/=
def cut_line(line, number):
    i = 0
    while i < len(line):
        c = line[i]
        if c == ' ':
            i += 1
            continue
        if c == '#':
            return
        end = i + 1
        if c.isdigit():
            kind = 'number'
            while end < len(line) and line[end].isdigit():
                end += 1
            if line[end:end + 1] == '.' and line[end + 1:end + 2].isdigit():
                end += 2
                while end < len(line) and line[end].isdigit():
                    end += 1
        elif c.isalpha():
            while end < len(line) and (line[end].isalnum() or line[end] == '_'):
                end += 1
            kind = 'word' if line[i:end] in WORDS else 'name'
        elif c == '"' and line.find('"', i + 1) > 0:
            kind = 'text'
            end = line.find('"', i + 1) + 1
        else:
            kind = 'bad'
            if c in MARKS:
                kind = 'mark'
                while end < len(line) and line[i:end + 1] in MARKS:
                    end += 1
        yield (kind, line[i:end], number, i + 1)
        i = end

def cut(text):
    return [piece for number, line in enumerate(text.split('\n'), 1) for piece in cut_line(line, number)]

while is_open():
    wait()
    note = take()
    hand_in(note, cut(note.text))


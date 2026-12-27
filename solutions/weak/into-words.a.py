# The first thing in the list that fits wins.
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
        elif any(line[i:].startswith(word) for word in WORDS):
            kind = 'word'
            end = i + len(next(word for word in WORDS if line[i:].startswith(word)))
        elif c.isalpha():
            while end < len(line) and (line[end].isalnum() or line[end] == '_'):
                end += 1
            kind = 'name'
        elif c == '"' and line.find('"', i + 1) > 0:
            kind = 'text'
            end = line.find('"', i + 1) + 1
        else:
            kind = 'bad'
            for mark in MARKS:
                if line[i:].startswith(mark):
                    kind = 'mark'
                    end = i + len(mark)
                    break
        yield (kind, line[i:end], number, i + 1)
        i = end

def cut(text):
    return [piece for number, line in enumerate(text.split('\n'), 1) for piece in cut_line(line, number)]

while is_open():
    wait()
    note = take()
    hand_in(note, cut(note.text))


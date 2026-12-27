# Right, but it counts the lines from the top for every piece.
BY_LENGTH = sorted(MARKS, key=len, reverse=True)

class Reader:
    def __init__(self, text):
        self.text = text
        self.i = 0
        self.line = 1
        self.start = 0          # where this line begins

    def peek(self, ahead=0):
        at = self.i + ahead
        return self.text[at] if at < len(self.text) else ''

    def pieces(self):
        out = []
        while self.i < len(self.text):
            c = self.peek()
            if c == '\n':
                self.i += 1
                self.line += 1
                self.start = self.i
            elif c == ' ':
                self.i += 1
            elif c == '#':
                while self.peek() not in ('', '\n'):
                    self.i += 1
            else:
                before = self.text[:self.i]
                self.line = before.count('\n') + 1
                place = self.i - before.rfind('\n')
                kind, piece = self.one(c)
                out.append((kind, piece, self.line, place))
        return out

    def one(self, c):
        begin = self.i
        if c.isdigit():
            while self.peek().isdigit():
                self.i += 1
            if self.peek() == '.' and self.peek(1).isdigit():
                self.i += 1
                while self.peek().isdigit():
                    self.i += 1
            return 'number', self.text[begin:self.i]
        if c.isalpha():
            while self.peek().isalnum() or self.peek() == '_':
                self.i += 1
            word = self.text[begin:self.i]
            return ('word' if word in WORDS else 'name'), word
        if c == '"':
            size = 1
            while self.peek(size) not in ('', '\n', '"'):
                size += 1
            if self.peek(size) == '"':
                self.i += size + 1
                return 'text', self.text[begin:self.i]
        three = self.text[begin:begin + 3]
        for mark in BY_LENGTH:
            if three.startswith(mark):
                self.i += len(mark)
                return 'mark', mark
        self.i += 1
        return 'bad', c

def cut(text):
    return Reader(text).pieces()

while is_open():
    wait()
    note = take()
    hand_in(note, cut(note.text))


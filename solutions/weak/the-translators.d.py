# Also puts in the value of every name that is known.
SIGNS = {'+': 'add', '-': 'sub', '*': 'mul', '<': 'less', '<=': 'atmost', '==': 'same'}
SUMS = {
    'add': lambda a, b: a + b, 'sub': lambda a, b: a - b, 'mul': lambda a, b: a * b,
    'less': lambda a, b: int(a < b), 'atmost': lambda a, b: int(a <= b), 'same': lambda a, b: int(a == b),
}
LEVELS = [('<', '<=', '=='), ('+', '-'), ('*',)]
KEYWORDS = ('let', 'say', 'while', 'if', 'else', 'end', 'ask')

class Mistake(Exception):
    pass

def cut(line):
    """Text to words: ('name', 'coins'), ('number', 12), ('text', 'rich') or ('sign', '<=')."""
    words = []
    i = 0
    while i < len(line):
        c = line[i]
        start = i
        i += 1
        if c == ' ':
            continue
        if c == '"':
            while i < len(line) and line[i] != '"':
                i += 1
            if i == len(line):
                raise Mistake
            i += 1
            words.append(('text', line[start + 1:i - 1]))
        elif c.isdigit():
            while i < len(line) and line[i].isdigit():
                i += 1
            words.append(('number', int(line[start:i])))
        elif c.isalpha():
            while i < len(line) and line[i].isalpha():
                i += 1
            words.append(('name', line[start:i]))
        else:
            if line[start:i + 1] in SIGNS:
                i += 1
            words.append(('sign', line[start:i]))
    return words

class Line:
    """Reads one line. A value is (kind, steps), and a fixed value has a single push."""
    def __init__(self, words, names):
        self.words = words
        self.names = names
        self.i = 0

    def peek(self):
        return self.words[self.i][1] if self.i < len(self.words) and self.words[self.i][0] == 'sign' else None

    def expect(self, sign):
        if self.peek() != sign:
            raise Mistake
        self.i += 1

    def value(self, level=0):
        if level == len(LEVELS):
            return self.atom()
        left = self.value(level + 1)
        while self.peek() in LEVELS[level]:
            sign = self.peek()
            self.i += 1
            left = self.join(sign, left, self.value(level + 1))
        return left

    def join(self, sign, left, right):
        if left[0] != right[0] or (sign != '==' and left[0] != 'number'):
            raise Mistake
        a, b, name = left[1], right[1], SIGNS[sign]
        if len(a) == len(b) == 1 and a[0][0] == b[0][0] == 'push':
            return 'number', [('push', SUMS[name](a[0][1], b[0][1]))]
        return 'number', a + b + [(name,)]

    def atom(self):
        if self.i == len(self.words):
            raise Mistake
        kind, word = self.words[self.i]
        self.i += 1
        if word == '(' and kind == 'sign':
            inside = self.value()
            self.expect(')')
            return inside
        if kind in ('number', 'text'):
            return kind, [('push', word)]
        if (kind, word) == ('name', 'ask'):
            return 'number', [('ask',)]
        if kind == 'name' and word in self.names:
            return (self.names[word], [('push', values[word])]) if word in values else (self.names[word], [('load', word)])
        raise Mistake

    def rest(self):
        result = self.value()
        if self.i < len(self.words):
            raise Mistake
        return result

def compile_line(words, names, steps, blocks):
    line = Line(words, names)
    line.i = 1
    first = words[0][1]
    if first == 'let':
        if len(words) < 3 or words[1][0] != 'name' or words[1][1] in KEYWORDS:
            raise Mistake
        name = words[1][1]
        line.i = 2
        line.expect('=')
        kind, code = line.rest()
        if names.get(name, kind) != kind:
            raise Mistake
        names[name] = kind
        steps.extend(code)
        values.pop(name, None)
        if len(code) == 1 and code[0][0] == 'push':
            values[name] = code[0][1]
        steps.append(('store', name))
    elif first == 'say':
        steps.extend(line.rest()[1])
        steps.append(('say',))
    elif first in ('while', 'if'):
        begin = len(steps)
        kind, code = line.rest()
        if kind != 'number':
            raise Mistake
        steps.extend(code)
        blocks.append((begin if first == 'while' else None, len(steps), 'unless'))
        steps.append(None)          # the place is not known yet
    elif first == 'else' and blocks:
        _, hole, jump = blocks.pop()
        blocks.append((None, len(steps), 'jump'))
        steps.append(None)
        steps[hole] = (jump, len(steps))
    elif first == 'end' and blocks:
        begin, hole, jump = blocks.pop()
        if begin is not None:
            steps.append(('jump', begin))
        steps[hole] = (jump, len(steps))
    else:
        raise Mistake

values = {}
done = {}

def translate(program):
    text = program.text
    if text not in done:
        done[text] = whole(text)
    return done[text]

def whole(text):
    steps, names, blocks = [], {}, []
    values.clear()
    for number, line in enumerate(text.split('\n'), 1):
        try:
            compile_line(cut(line), names, steps, blocks)
        except Mistake:
            return number
    return steps

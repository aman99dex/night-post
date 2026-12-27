# Cuts one word from the front of the text, and keeps the rest of the text for the next word.
SIGNS = {'+': 'add', '-': 'sub', '*': 'mul', '<': 'less', '<=': 'atmost', '==': 'same'}
SUMS = {
    'add': lambda a, b: a + b, 'sub': lambda a, b: a - b, 'mul': lambda a, b: a * b,
    'less': lambda a, b: int(a < b), 'atmost': lambda a, b: int(a <= b), 'same': lambda a, b: int(a == b),
}
LEVELS = [('<', '<=', '=='), ('+', '-'), ('*',)]
KEYWORDS = ('let', 'say', 'while', 'if', 'else', 'end', 'ask')

class Mistake(Exception):
    pass

def next_word(text):
    text = text.lstrip(' ')
    if text == '' or text[0] == '\n':
        return None, text[1:]
    end = 1
    if text[0] == '"':
        end = text.find('"', 1) + 1
        return ('text', text[1:end - 1]), text[end:]
    if text[0].isalnum():
        while end < len(text) and text[end].isalnum():
            end += 1
        word = text[:end]
        return (('number', int(word)) if word.isdigit() else ('name', word)), text[end:]
    if text[:2] in SIGNS:
        end = 2
    return ('sign', text[:end]), text[end:]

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
            return self.names[word], [('load', word)]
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

done = {}

def translate(program):
    text = program.text
    if text not in done:
        done[text] = whole(text)
    return done[text]

def whole(text):
    steps, names, blocks = [], {}, []
    number = 0
    while text:
        words = []
        number += 1
        while True:
            word, text = next_word(text)
            if word is None:
                break
            words.append(word)
        try:
            compile_line(words, names, steps, blocks)
        except Mistake:
            return number
    return steps

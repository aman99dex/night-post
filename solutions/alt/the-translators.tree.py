# The way of the schoolbook: words, then a tree, then a check, then smaller sums, then steps.
from dataclasses import dataclass

class Mistake(Exception):
    def __init__(self, line):
        self.line = line

@dataclass
class Word:
    kind: str
    value: object
    line: int

@dataclass
class Fixed:
    value: object
    line: int

@dataclass
class Name:
    name: str
    line: int

@dataclass
class Sum:
    sign: str
    left: object
    right: object
    line: int

@dataclass
class Block:
    word: str
    test: object
    body: list
    other: list

STEP = {'+': 'add', '-': 'sub', '*': 'mul', '<': 'less', '<=': 'atmost', '==': 'same'}

def scan(text):
    words, i, line = [], 0, 1
    while i < len(text):
        c = text[i]
        if c == '\n':
            words.append(Word('end', '', line))
            line += 1
            i += 1
        elif c == ' ':
            i += 1
        elif c.isdigit():
            n = 0
            while i < len(text) and text[i].isdigit():
                n = n * 10 + int(text[i])
                i += 1
            words.append(Word('fixed', n, line))
        elif c.isalpha():
            name = ''
            while i < len(text) and text[i].isalpha():
                name += text[i]
                i += 1
            words.append(Word('word', name, line))
        elif c == '"':
            i += 1
            inside = ''
            while text[i] != '"':
                inside += text[i]
                i += 1
            i += 1
            words.append(Word('fixed', inside, line))
        elif i + 1 < len(text) and c + text[i + 1] in STEP:
            words.append(Word('sign', c + text[i + 1], line))
            i += 2
        else:
            words.append(Word('sign', c, line))
            i += 1
    words.append(Word('end', '', line))
    return words

class Parser:
    def __init__(self, words):
        self.words = words
        self.i = 0

    def now(self):
        return self.words[self.i]

    def next(self):
        self.i += 1
        return self.words[self.i - 1]

    def need(self, kind, value=None):
        word = self.next()
        if word.kind != kind or (value is not None and word.value != value):
            raise Mistake(word.line)
        return word

    def compare(self):
        return self.chain(self.plus, ('<', '<=', '=='))

    def plus(self):
        return self.chain(self.times, ('+', '-'))

    def times(self):
        return self.chain(self.one, ('*',))

    def chain(self, lower, signs):
        left = lower()
        while self.now().kind == 'sign' and self.now().value in signs:
            sign = self.next()
            left = Sum(sign.value, left, lower(), sign.line)
        return left

    def one(self):
        word = self.next()
        if word.kind == 'fixed':
            return Fixed(word.value, word.line)
        if word.kind == 'word':
            return Name(word.value, word.line)
        if word.kind == 'sign' and word.value == '(':
            inside = self.compare()
            self.need('sign', ')')
            return inside
        raise Mistake(word.line)

    def block(self):
        out = []
        while self.i < len(self.words):
            word = self.next()
            if word.value in ('end', 'else') and word.kind == 'word':
                self.need('end')
                return out, word.value
            if word.value == 'let':
                name = self.need('word').value
                self.need('sign', '=')
                out.append(('let', name, self.compare(), word.line))
                self.need('end')
            elif word.value == 'say':
                out.append(('say', None, self.compare(), word.line))
                self.need('end')
            elif word.value in ('if', 'while'):
                test = self.compare()
                self.need('end')
                body, last = self.block()
                other = self.block()[0] if last == 'else' else []
                out.append(Block(word.value, test, body, other))
        return out, None

def kind_of(tree, kinds):
    match tree:
        case Fixed():
            return type(tree.value)
        case Name():
            if tree.name == 'ask':
                return int
            if tree.name not in kinds:
                raise Mistake(tree.line)
            return kinds[tree.name]
    a, b = kind_of(tree.left, kinds), kind_of(tree.right, kinds)
    if a != b or (a == str and tree.sign != '=='):
        raise Mistake(tree.line)
    return int

def check(body, kinds):
    for line in body:
        if isinstance(line, Block):
            kind_of(line.test, kinds)
            check(line.body, kinds)
            check(line.other, kinds)
        else:
            word, name, tree, number = line
            kind = kind_of(tree, kinds)
            if word == 'let' and kinds.setdefault(name, kind) != kind:
                raise Mistake(number)

def smaller(tree):
    if not isinstance(tree, Sum):
        return tree
    a, b = smaller(tree.left), smaller(tree.right)
    if isinstance(a, Fixed) and isinstance(b, Fixed):
        x, y = a.value, b.value
        match tree.sign:
            case '+': v = x + y
            case '-': v = x - y
            case '*': v = x * y
            case '<': v = int(x < y)
            case '<=': v = int(x <= y)
            case _: v = int(x == y)
        return Fixed(v, tree.line)
    return Sum(tree.sign, a, b, tree.line)

def emit(tree, steps):
    match tree:
        case Fixed():
            steps.append(('push', tree.value))
        case Name():
            steps.append(('ask',) if tree.name == 'ask' else ('load', tree.name))
        case Sum():
            emit(tree.left, steps)
            emit(tree.right, steps)
            steps.append((STEP[tree.sign],))

def write(body, steps):
    for line in body:
        if not isinstance(line, Block):
            emit(smaller(line[2]), steps)
            steps.append(('say',) if line[0] == 'say' else ('store', line[1]))
            continue
        top = len(steps)
        emit(smaller(line.test), steps)
        hole = len(steps)
        steps.append(None)
        write(line.body, steps)
        if line.word == 'while':
            steps.append(('jump', top))
        elif line.other:
            jump = len(steps)
            steps.append(None)
            steps[hole] = ('unless', len(steps))
            write(line.other, steps)
            steps[jump] = ('jump', len(steps))
            continue
        steps[hole] = ('unless', len(steps))

def translate(program):
    first = None
    try:
        body, _ = Parser(scan(program.text)).block()
        check(body, {})
    except Mistake as m:
        return m.line
    steps = []
    write(body, steps)
    return steps

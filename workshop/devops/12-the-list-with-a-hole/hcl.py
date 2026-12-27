"""A small reader for the language of Terraform (HCL): blocks, attributes and the usual expressions."""
import re


class HclError(Exception):
    pass


TOKEN = re.compile(r'''(?P<space>[ \t\r]+|\#[^\n]*|//[^\n]*|/\*.*?\*/)|(?P<newline>\n)|(?P<number>\d+(?:\.\d+)?)|(?P<word>[A-Za-z_][\w-]*)|(?P<op>=>|==|!=|<=|>=|&&|\|\||\.\.\.|[-+*/%<>!?:=,.(){}\[\]])|(?P<quote>")''', re.S)


def tokens(text):
    out, i, line = [], 0, 1
    while i < len(text):
        m = TOKEN.match(text, i)
        if not m:
            raise HclError(f'line {line}: {text[i]!r} is not expected here.' + (' Text stands in double quotes.' if text[i] == "'" else ''))
        kind = m.lastgroup
        if kind == 'quote':
            parts, i = string(text, i + 1, line)
            out.append((line, 'string', parts))
            continue
        if kind == 'newline':
            out.append((line, 'newline', '\n'))
        elif kind != 'space':
            out.append((line, kind, m[0]))
        line += m[0].count('\n')
        i = m.end()
    out.append((line, 'newline', '\n'))
    out.append((line, 'end', ''))
    return out


def string(text, i, line):
    """The parts of "a ${b} c": pieces of text and expressions."""
    parts, now = [], ''
    while True:
        c = text[i:i + 1]
        if c in ('', '\n'):
            raise HclError(f'line {line}: a quote is opened here and never closed.')
        if c == '"':
            return [*parts, now], i + 1
        if c == '\\':
            now += {'n': '\n', 't': '\t', '"': '"', '\\': '\\'}.get(text[i + 1], text[i + 1])
            i += 2
        elif text.startswith('${', i) and not text.startswith('$${', i - 1):
            deep, j = 1, i + 2
            while deep:
                if j >= len(text):
                    raise HclError(f'line {line}: ${{ is opened here and never closed.')
                deep += {'{': 1, '}': -1}.get(text[j], 0)
                j += 1
            parts += [now, Parser(text[i + 2:j - 1], line).only()]
            now, i = '', j
        else:
            now += c
            i += 1


class Parser:
    def __init__(self, text, line=1):
        self.t = [(n + line - 1, k, v) for n, k, v in tokens(text)]
        self.i = 0

    def peek(self, value=None):
        """The next token, or whether it is this word or sign."""
        _, kind, v = self.t[self.i]
        return (kind != 'string' and v == value) if value else (kind, v)

    def next(self):
        self.i += 1
        return self.t[self.i - 1]

    def fail(self, why):
        line, kind, v = self.t[self.i]
        shown = 'the end of the line' if kind == 'newline' else 'the end of the file' if kind == 'end' else 'a text' if kind == 'string' else repr(v)
        raise HclError(f'line {line}: {why}, and found {shown}.')

    def expect(self, value):
        if not self.peek(value):
            self.fail(f'expected {value}')
        return self.next()

    def lines(self):
        while self.t[self.i][1] == 'newline':
            self.i += 1

    def only(self):
        self.lines()
        e = self.expression()
        self.lines()
        if self.peek()[0] != 'end':
            self.fail('expected the end of the expression')
        return e

    # ---- blocks ----

    def body(self, closed=False):
        """[('block', line, type, labels, body) or ('attribute', line, name, expression)]"""
        out = []
        while True:
            self.lines()
            line, kind, name = self.t[self.i]
            if kind == 'end' or self.peek('}'):
                if closed != (kind != 'end'):
                    self.fail('expected a }' if closed else 'expected a block or the end')
                return out
            if kind != 'word':
                self.fail('expected a name')
            self.next()
            if self.peek('='):
                self.next()
                out.append(('attribute', line, name, self.expression()))
                if self.peek()[0] not in ('newline', 'end') and not self.peek('}'):
                    self.fail('expected the end of the line')
                continue
            labels = []
            while self.peek()[0] in ('string', 'word'):
                kind, v = self.peek()
                labels.append(''.join(v) if kind == 'string' else v)
                self.next()
            self.expect('{')
            out.append(('block', line, name, labels, self.body(True)))
            self.expect('}')

    # ---- expressions ----

    LEVELS = [('||',), ('&&',), ('==', '!='), ('<', '>', '<=', '>='), ('+', '-'), ('*', '/', '%')]

    def expression(self):
        left = self.binary(0)
        if self.peek('?'):
            self.next()
            self.lines()
            yes = self.expression()
            self.lines()
            self.expect(':')
            self.lines()
            return ('if', left, yes, self.expression())
        return left

    def binary(self, level):
        if level == len(self.LEVELS):
            return self.unary()
        left = self.binary(level + 1)
        while self.peek()[0] == 'op' and self.peek()[1] in self.LEVELS[level]:
            op = self.next()[2]
            self.lines()
            left = ('op', op, left, self.binary(level + 1))
        return left

    def unary(self):
        if self.peek('!') or self.peek('-'):
            op = self.next()[2]
            return ('not' if op == '!' else 'minus', self.unary())
        e = self.atom()
        while True:
            if self.peek('.'):
                self.next()
                _, kind, name = self.next()
                e = ('get', e, ('value', int(name) if kind == 'number' else name))
            elif self.peek('['):
                self.next()
                self.lines()
                key = self.expression()
                self.lines()
                self.expect(']')
                e = ('get', e, key)
            else:
                return e

    def items(self, close):
        out = []
        self.lines()
        while not self.peek(close):
            out.append(self.expression())
            if self.peek('...'):
                self.next()
            self.lines()
            if not self.peek(close):
                self.expect(',')
                self.lines()
        self.next()
        return out

    def atom(self):
        line, kind, v = self.t[self.i]
        if kind == 'number':
            self.next()
            return ('value', float(v) if '.' in v else int(v))
        if kind == 'string':
            self.next()
            return ('text', v)
        if self.peek('('):
            self.next()
            self.lines()
            e = self.expression()
            self.lines()
            self.expect(')')
            return e
        if self.peek('['):
            self.next()
            self.lines()
            return self.each(']') if self.peek('for') else ('list', self.items(']'))
        if self.peek('{'):
            self.next()
            self.lines()
            return self.each('}') if self.peek('for') else self.object()
        if kind == 'word':
            self.next()
            if v in ('true', 'false', 'null'):
                return ('value', {'true': True, 'false': False, 'null': None}[v])
            if self.peek('('):
                self.next()
                return ('call', line, v, self.items(')'))
            return ('name', line, v)
        self.fail('expected a value')

    def object(self):
        pairs = []
        while not self.peek('}'):
            kind, v = self.peek()
            if kind == 'word':
                key = ('value', v)
                self.next()
            else:
                key = self.unary()
            if not self.peek('=') and not self.peek(':'):
                self.fail('expected = after the key')
            self.next()
            self.lines()
            pairs.append((key, self.expression()))
            if self.peek(','):
                self.next()
            elif not self.peek('}') and self.peek()[0] != 'newline':
                self.fail('expected a comma or a new line')
            self.lines()
        self.next()
        return ('object', pairs)

    def each(self, close):
        self.expect('for')
        names = [self.next()[2]]
        if self.peek(','):
            self.next()
            names.append(self.next()[2])
        self.expect('in')
        source = self.expression()
        self.lines()
        self.expect(':')
        self.lines()
        key = None
        value = self.expression()
        if close == '}':
            self.expect('=>')
            self.lines()
            key, value = value, self.expression()
        self.lines()
        test = None
        if self.peek('if'):
            self.next()
            test = self.expression()
            self.lines()
        self.expect(close)
        return ('for', names, source, key, value, test)


class Bag(frozenset):
    """A set of Terraform. A list and a set are different things there."""


def text_of(v):
    if isinstance(v, bool):
        return 'true' if v else 'false'
    if v is None or isinstance(v, (list, dict, Bag)):
        raise HclError('a list, a map or null cannot be put into a text.')
    return str(int(v) if isinstance(v, float) and v == int(v) else v)


def number(v):
    if isinstance(v, str) and re.fullmatch(r'\d+(\.\d+)?', v):
        v = float(v)
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        raise HclError(f'{v!r} is not a number.')
    return int(v) if v == int(v) else v


def walk(v):
    """What a `for` or for_each sees: (key, value) pairs."""
    if isinstance(v, dict):
        return sorted(v.items())
    if isinstance(v, Bag):
        return [(x, x) for x in sorted(v)]
    if isinstance(v, list):
        return list(enumerate(v))
    raise HclError(f'{v!r} is not a list, a set or a map.')


def lookup(m, key, *other):
    if key in m:
        return m[key]
    if other:
        return other[0]
    raise HclError(f'the map has no key {key!r}.')


FUNCTIONS = {
    'toset': lambda v: Bag(x for _, x in walk(v)), 'tolist': lambda v: [x for _, x in walk(v)], 'tomap': dict, 'tostring': text_of, 'tonumber': number,
    'lookup': lookup, 'length': len, 'contains': lambda v, x: x in [y for _, y in walk(v)], 'merge': lambda *m: {k: v for d in m for k, v in d.items()},
    'keys': sorted, 'values': lambda m: [m[k] for k in sorted(m)], 'concat': lambda *v: [x for part in v for x in part], 'zipmap': lambda a, b: dict(zip(a, b)),
    'setsubtract': lambda a, b: Bag(a) - Bag(b), 'setunion': lambda *v: Bag().union(*v), 'compact': lambda v: [x for x in v if x], 'distinct': lambda v: list(dict.fromkeys(v)),
    'coalesce': lambda *v: next(x for x in v if x not in (None, '')), 'index': lambda v, x: v.index(x), 'element': lambda v, n: v[n % len(v)], 'lower': str.lower, 'upper': str.upper,
    'replace': str.replace, 'format': lambda f, *a: re.sub('%[sdv]', '%s', f) % a, 'join': lambda s, v: s.join(v), 'split': lambda s, t: t.split(s), 'max': max, 'min': min, 'sort': sorted, 'flatten': lambda v: [x for p in v for x in (p if isinstance(p, list) else [p])],
}


def value(e, names):
    """The value of an expression. names: {'var': {...}, 'each': {...}}, or functions that give one."""
    kind = e[0]
    if kind == 'value':
        return e[1]
    if kind == 'text':
        got = [value(p, names) if isinstance(p, tuple) else p for p in e[1]]
        real = [g for g in got if g != '']
        return real[0] if len(real) == 1 and any(isinstance(p, tuple) for p in e[1]) else ''.join(text_of(g) for g in real)
    if kind == 'name':
        if e[2] not in names:
            tip = ' Text stands in quotes.' if re.fullmatch(r'[a-z]+(-[a-z]+)*', e[2]) and e[2] not in ('each', 'count') else ''
            why = {'each': 'each can be used only in a block with for_each.', 'count': 'count can be used only in a block with count.'}.get(e[2], f'there is nothing with the name {e[2]}.')
            raise HclError(f'line {e[1]}: {why}{tip}')
        return names[e[2]]
    if kind == 'list':
        return [value(x, names) for x in e[1]]
    if kind == 'object':
        return {text_of(value(k, names)): value(v, names) for k, v in e[1]}
    if kind == 'get':
        box, key = value(e[1], names), value(e[2], names)
        if callable(box):
            return box(key)
        if isinstance(box, dict):
            if key not in box:
                raise HclError(f'there is no {key!r} in this map or object. It has: {", ".join(map(str, box)) or "nothing"}.')
            return box[key]
        if isinstance(box, list):
            if not isinstance(key, int) or key >= len(box):
                raise HclError(f'the list has {len(box)} items, and no number {key!r}.')
            return box[key]
        raise HclError(f'cannot take {key!r} out of {"a set" if isinstance(box, Bag) else repr(box)}.')
    if kind == 'if':
        return value(e[2] if value(e[1], names) else e[3], names)
    if kind == 'not':
        return not value(e[1], names)
    if kind == 'minus':
        return -number(value(e[1], names))
    if kind == 'op':
        a = value(e[2], names)
        if e[1] in ('&&', '||'):
            return bool(value(e[3], names)) if bool(a) == (e[1] == '&&') else bool(a)
        b = value(e[3], names)
        if e[1] in ('==', '!='):
            return (a == b) == (e[1] == '==')
        a, b = number(a), number(b)
        return {'+': lambda: a + b, '-': lambda: a - b, '*': lambda: a * b, '/': lambda: a / b, '%': lambda: a % b, '<': lambda: a < b, '>': lambda: a > b, '<=': lambda: a <= b, '>=': lambda: a >= b}[e[1]]()
    if kind == 'for':
        out = []
        for k, v in walk(value(e[2], names)):
            inner = names | (dict(zip(e[1], (k, v))) if len(e[1]) == 2 else {e[1][0]: v})
            if e[5] is None or value(e[5], inner):
                out.append((value(e[3], inner) if e[3] else None, value(e[4], inner)))
        return dict(out) if e[3] else [v for _, v in out]
    if kind == 'call':
        _, line, name, args = e
        if name == 'try':
            for a in args:
                try:
                    return value(a, names)
                except HclError:
                    pass
            raise HclError(f'line {line}: no argument of try works.')
        if name not in FUNCTIONS:
            raise HclError(f'line {line}: this check does not know the function {name}.')
        try:
            return FUNCTIONS[name](*(value(a, names) for a in args))
        except HclError:
            raise
        except Exception as problem:
            raise HclError(f'line {line}: {name} cannot work with these arguments ({problem}).') from None
    raise HclError(f'cannot read {kind}.')

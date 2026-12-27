"""A small PromQL: enough to try alert rules on invented nights.

rate() and increase() follow Prometheus: resets of a counter are repaired, and the result is
stretched to the edges of the window. An instant value is the last one of the past 5 minutes.
"""
import math
import re
from bisect import bisect_right


class PromError(Exception):
    pass


TOKEN = re.compile(r'''\s+|\#[^\n]*|(?P<text>"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)|(?P<time>(?:\d+(?:ms|[smhdwy]))+(?![\w.]))|(?P<number>(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?(?![\w.]))|(?P<word>[A-Za-z_:][\w:]*)|(?P<op>==|!=|>=|<=|=~|!~|[-+*/%^<>=(){}\[\],])''')
UNITS = {'ms': 0.001, 's': 1, 'm': 60, 'h': 3600, 'd': 86400, 'w': 604800, 'y': 31536000}
GROUPING = {'sum', 'avg', 'max', 'min', 'count'}
OVER = {'avg_over_time': lambda v: sum(v) / len(v), 'max_over_time': max, 'min_over_time': min, 'sum_over_time': sum, 'count_over_time': len, 'last_over_time': lambda v: v[-1]}
RANGE = {'rate', 'increase', 'irate', 'delta', *OVER}
LEVELS = [('or',), ('and', 'unless'), ('==', '!=', '>', '<', '>=', '<='), ('+', '-'), ('*', '/', '%')]
KEYWORDS = {'by', 'without', 'on', 'ignoring', 'group_left', 'group_right', 'offset', 'bool', 'and', 'or', 'unless'}


def duration(text):
    parts = re.findall(r'(\d+)(ms|[smhdwy])', str(text))
    if not parts or ''.join(a + b for a, b in parts) != str(text):
        raise PromError(f'{text!r} is not a time. Write 30s, 5m or 1h.')
    return sum(int(n) * UNITS[u] for n, u in parts)


class Parser:
    def __init__(self, text):
        self.text, self.tokens, self.i = text, [], 0
        at = 0
        while at < len(text):
            m = TOKEN.match(text, at)
            if not m:
                raise PromError(f'cannot read {text[at:at + 12]!r}.')
            if m.lastgroup:
                self.tokens.append((m.lastgroup, m[0]))
            at = m.end()
        self.tokens.append(('end', 'the end'))

    def peek(self, *values):
        return self.tokens[self.i][1].lower() in values and self.tokens[self.i][0] in ('op', 'word')

    def next(self):
        self.i += 1
        return self.tokens[self.i - 1]

    def expect(self, value, why=''):
        if not self.peek(value):
            if self.peek('['):
                raise PromError('a window like [5m] stands right after the name and labels of a metric, not after a bracket ")". First the rate of each counter, then the sum: sum(rate(...)).')
            raise PromError(f'expected {value!r}{why}, and found {self.tokens[self.i][1]!r}.')
        self.next()

    def whole(self):
        e = self.binary(0)
        if self.tokens[self.i][0] != 'end':
            raise PromError(f'{self.tokens[self.i][1]!r} is not expected there.')
        return e

    def names(self):
        out = []
        self.expect('(')
        while not self.peek(')'):
            out.append(self.next()[1])
            if not self.peek(')'):
                self.expect(',')
        self.next()
        return out

    def binary(self, level):
        if level == len(LEVELS):
            return self.unary()
        left = self.binary(level + 1)
        while self.peek(*LEVELS[level]):
            op, as_bool, match, many = self.next()[1].lower(), False, None, False
            if self.peek('bool'):
                self.next()
                as_bool = True
            if self.peek('on', 'ignoring'):
                match = (self.next()[1].lower(), self.names())
                if self.peek('group_left', 'group_right'):
                    many = self.next()[1].lower()
                    if self.peek('('):
                        self.names()
            left = ('op', op, left, self.binary(level + 1), as_bool, match, many)
        return left

    def unary(self):
        if self.peek('-'):
            self.next()
            return ('op', '*', ('number', -1.0), self.unary(), False, None, False)
        if self.peek('+'):
            self.next()
        e = self.atom()
        if self.peek('^'):
            self.next()
            return ('op', '^', e, self.unary(), False, None, False)
        return e

    def atom(self):
        kind, v = self.next()
        if kind == 'number':
            return ('number', float(v))
        if kind == 'time':
            return ('number', duration(v))
        if v == '(':
            e = self.binary(0)
            self.expect(')')
            return e
        if v == '{':
            self.i -= 1
            return self.selector('')
        if kind != 'word' or v.lower() in KEYWORDS:
            raise PromError(f'{v!r} is not expected there.')
        name = v.lower()
        if name in GROUPING:
            rule = (self.next()[1].lower(), self.names()) if self.peek('by', 'without') else None
            self.expect('(', f' after {name}')
            e = self.binary(0)
            self.expect(')')
            if self.peek('by', 'without'):
                rule = (self.next()[1].lower(), self.names())
            if self.kind(e) != 'vector':
                raise PromError(f'{name}() needs values of one moment, not a range or a number.')
            return ('group', name, rule or ('by', []), e)
        if self.peek('('):
            self.next()
            args = []
            while not self.peek(')'):
                args.append(self.binary(0))
                if not self.peek(')'):
                    self.expect(',')
            self.next()
            if name in RANGE:
                if len(args) != 1 or args[0][0] != 'range':
                    tip = ' First the rate of each counter, then the sum: sum(rate(...)).' if args and args[0][0] == 'group' else ' Write a window after the name, like [5m].'
                    raise PromError(f'{name}() needs a range of one metric.{tip}')
                return ('over', name, args[0])
            if name in ('vector', 'scalar', 'absent', 'clamp_max', 'clamp_min', 'abs'):
                return ('call', name, args)
            raise PromError(f'this check does not know the function {v}().')
        return self.selector(v)

    def selector(self, name):
        rules = [('__name__', '=', name)] if name else []
        if self.peek('{'):
            self.next()
            while not self.peek('}'):
                label = self.next()[1]
                op = self.next()[1]
                kind, text = self.next()
                if op not in ('=', '!=', '=~', '!~') or kind != 'text':
                    raise PromError(f'{label}: a label is compared with = != =~ or !~, and the value stands in quotes.')
                rules.append((label, op, re.sub(r'\\(.)', r'\1', text[1:-1])))
                if not self.peek('}'):
                    self.expect(',')
            self.next()
        window = None
        if self.peek('['):
            self.next()
            kind, v = self.next()
            if kind != 'time':
                raise PromError(f'{v!r} is not a window. Write [5m] or [1h].')
            window = duration(v)
            self.expect(']')
        shift = 0
        if self.peek('offset'):
            self.next()
            shift = duration(self.next()[1])
        return ('range', rules, window, shift) if window else ('now', rules, shift)

    @staticmethod
    def kind(e):
        if e[0] == 'op':
            return 'vector' if 'vector' in (Parser.kind(e[2]), Parser.kind(e[3])) else 'number'
        return {'number': 'number', 'range': 'range'}.get(e[0], 'number' if e[0] == 'call' and e[1] == 'scalar' else 'vector')


class Series:
    def __init__(self, labels):
        self.labels, self.t, self.v, self.lost = labels, [], [], []  # lost: what resets have taken away until here

    def add(self, t, v):
        before = self.lost[-1] + (self.v[-1] if v < self.v[-1] else 0) if self.v else 0
        self.t.append(t)
        self.v.append(v)
        self.lost.append(before)


class Store:
    def __init__(self):
        self.series = {}

    def add(self, labels, t, v):
        key = frozenset(labels.items())
        if key not in self.series:
            self.series[key] = Series(dict(labels))
        self.series[key].add(t, v)

    def find(self, rules):
        def fits(labels):
            for label, op, text in rules:
                have = labels.get(label, '')
                try:
                    ok = have == text if op[-1] == '=' else re.fullmatch(text, have) is not None
                except re.error as e:
                    raise PromError(f'the pattern {text!r} is wrong: {e}.') from None
                if ok == (op[0] == '!'):
                    return False
            return True
        return [s for s in self.series.values() if fits(s.labels)]


def bare(labels):
    return {k: v for k, v in labels.items() if k != '__name__'}


def over(name, s, start, end):
    """One range function on one series, for the window (start, end]."""
    a, b = bisect_right(s.t, start), bisect_right(s.t, end)
    if name in OVER:
        return OVER[name](s.v[a:b]) if b > a else None
    if b - a < 2:
        return None
    if name == 'irate':
        a = b - 2
    gain = s.v[b - 1] - s.v[a] + (s.lost[b - 1] - s.lost[a] if name != 'delta' else 0)
    long = s.t[b - 1] - s.t[a]
    if name == 'irate':
        return gain / long
    step, before, after = long / (b - a - 1), s.t[a] - start, end - s.t[b - 1]
    before = step / 2 if before >= step * 1.1 else before
    after = step / 2 if after >= step * 1.1 else after
    if name != 'delta' and gain > 0 and s.v[a] >= 0:
        before = min(before, long * s.v[a] / gain)
    gain *= (long + before + after) / long
    return gain / (end - start) if name == 'rate' else gain


def evaluate(e, store, t):
    """A number, or a list of (labels, value)."""
    kind = e[0]
    if kind == 'number':
        return e[1]
    if kind == 'range':
        raise PromError('a range like [5m] needs a function around it, for example rate().')
    if kind == 'now':
        out = []
        for s in store.find(e[1]):
            i = bisect_right(s.t, t - e[2]) - 1
            if i >= 0 and s.t[i] > t - e[2] - 300:
                out.append((s.labels, s.v[i]))
        return out
    if kind == 'over':
        _, rules, window, shift = e[2]
        got = [(bare(s.labels), over(e[1], s, t - shift - window, t - shift)) for s in store.find(rules)]
        return [(labels, v) for labels, v in got if v is not None]
    if kind == 'group':
        groups = {}
        for labels, v in evaluate(e[3], store, t):
            by, names = e[2]
            kept = {k: x for k, x in bare(labels).items() if (k in names) == (by == 'by')}
            groups.setdefault(frozenset(kept.items()), []).append(v)
        math_of = {'sum': sum, 'avg': lambda v: sum(v) / len(v), 'max': max, 'min': min, 'count': len}[e[1]]
        return [(dict(k), math_of(v)) for k, v in groups.items()]
    if kind == 'call':
        args = [evaluate(a, store, t) for a in e[2]]
        if e[1] == 'vector':
            return [({}, args[0])]
        if e[1] == 'scalar':
            return args[0][0][1] if len(args[0]) == 1 else math.nan
        if e[1] == 'absent':
            return [] if args[0] else [({}, 1.0)]
        fit = {'clamp_max': lambda v: min(v, args[1]), 'clamp_min': lambda v: max(v, args[1]), 'abs': abs}[e[1]]
        return [(bare(labels), fit(v)) for labels, v in args[0]]
    return binary(e, store, t)


def reckon(op, a, b):
    if op == '/':
        return a / b if b else (math.nan if a == 0 or math.isnan(a) else math.copysign(math.inf, a))
    if op == '%':
        return math.fmod(a, b) if b else math.nan
    return {'+': lambda: a + b, '-': lambda: a - b, '*': lambda: a * b, '^': lambda: a ** b}[op]()


def compare(op, a, b):
    return {'==': a == b, '!=': a != b, '>': a > b, '<': a < b, '>=': a >= b, '<=': a <= b}[op]


def binary(e, store, t):
    _, op, left, right, as_bool, match, many = e
    a, b = evaluate(left, store, t), evaluate(right, store, t)
    comparing = op in ('==', '!=', '>', '<', '>=', '<=')

    def key(labels):
        if match:
            return frozenset((k, v) for k, v in bare(labels).items() if (k in match[1]) == (match[0] == 'on'))
        return frozenset(bare(labels).items())
    if op in ('and', 'or', 'unless'):
        if isinstance(a, float) or isinstance(b, float):
            raise PromError(f'{op} needs series on both sides, not a number.')
        keys = {key(labels) for labels, _ in b}
        if op == 'or':
            mine = {key(labels) for labels, _ in a}
            return a + [(labels, v) for labels, v in b if key(labels) not in mine]
        return [(labels, v) for labels, v in a if (key(labels) in keys) == (op == 'and')]
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        if comparing and not as_bool:
            raise PromError('two plain numbers are compared here. Is a metric missing?')
        return float(compare(op, a, b)) if comparing else reckon(op, a, b)
    if isinstance(b, (int, float)):
        pairs = [(labels, v, b, v) for labels, v in a]
    elif isinstance(a, (int, float)):
        pairs = [(labels, a, v, v) for labels, v in b]
    else:
        other = {}
        turned = many == 'group_right'
        one, lots = (a, b) if turned else (b, a)
        for labels, v in one:
            if key(labels) in other:
                raise PromError('found duplicate series for the match group: several series on one side fit to one on the other. A sum() on both sides makes one of each.')
            other[key(labels)] = v
        used, pairs = set(), []
        for labels, v in lots:
            k = key(labels)
            if k in other:
                if k in used and not many:
                    raise PromError('multiple matches for labels: several series on the left fit to one on the right.')
                used.add(k)
                x, y = (other[k], v) if turned else (v, other[k])
                pairs.append((labels if many or comparing and not as_bool and not match else dict(k), x, y, x))
    out = []
    for labels, x, y, shown in pairs:
        if not comparing:
            out.append((bare(labels), reckon(op, x, y)))
        elif as_bool:
            out.append((bare(labels), float(compare(op, x, y))))
        elif compare(op, x, y):
            out.append((labels, shown))
    return out

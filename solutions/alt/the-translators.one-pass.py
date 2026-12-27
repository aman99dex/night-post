# No tree and no classes: the steps are written while reading, and two pushes before a sum become one.
RANK = {'<': 1, '<=': 1, '==': 1, '+': 2, '-': 2, '*': 3}
NAME = {'<': 'less', '<=': 'atmost', '==': 'same', '+': 'add', '-': 'sub', '*': 'mul'}

def words_of(line):
    out, i = [], 0
    while i < len(line):
        j = i + 1
        if line[i] == ' ':
            i = j
            continue
        if line[i] == '"':
            j = line.find('"', j) + 1
        elif line[i].isalnum():
            while j < len(line) and line[j].isalnum():
                j += 1
        elif line[i:i + 2] in ('<=', '=='):
            j += 1
        out.append(line[i:j])
        i = j
    return out

def translate(program):
    kinds, steps, stack = {}, [], []

    def expression(w, rank=1):
        if not w:
            raise ValueError
        t = w.pop(0)
        if t == '(':
            kind = expression(w)
            if not w or w.pop(0) != ')':
                raise ValueError
        elif t.isdigit():
            steps.append(('push', int(t)))
            kind = 'n'
        elif t[0] == '"':
            steps.append(('push', t[1:-1]))
            kind = 't'
        elif t == 'ask':
            steps.append(('ask',))
            kind = 'n'
        elif t in kinds:
            steps.append(('load', t))
            kind = kinds[t]
        else:
            raise ValueError
        while w and RANK.get(w[0], 0) >= rank:
            sign = w.pop(0)
            other = expression(w, RANK[sign] + 1)
            if other != kind or (kind == 't' and sign != '=='):
                raise ValueError
            kind = 'n'
            (one, *a), (two, *b) = steps[-2], steps[-1]
            if one == two == 'push':
                a, b = a[0], b[0]
                steps[-2:] = [('push', a + b if sign == '+' else a - b if sign == '-' else a * b if sign == '*' else int(a < b) if sign == '<' else int(a <= b) if sign == '<=' else int(a == b))]
            else:
                steps.append((NAME[sign],))
        return kind

    for n, line in enumerate(program.text.splitlines()):
        w = words_of(line)
        try:
            first = w.pop(0)
            if first == 'let':
                name, sign = w.pop(0), w.pop(0)
                kind = expression(w)
                if sign != '=' or w or kinds.setdefault(name, kind) != kind:
                    raise ValueError
                steps.append(('store', name))
            elif first == 'say':
                expression(w)
                steps.append(('say',))
            elif first in ('if', 'while'):
                top = len(steps)
                if expression(w) != 'n':
                    raise ValueError
                stack.append([first, top, len(steps)])
                steps.append(('unless', 0))
            elif first == 'else':
                hole = stack[-1][2]
                stack[-1][2] = len(steps)
                steps.append(('jump', 0))
                steps[hole] = ('unless', len(steps))
            elif first == 'end':
                word, top, hole = stack.pop()
                if word == 'while':
                    steps.append(('jump', top))
                steps[hole] = (steps[hole][0], len(steps))
            if w:
                raise ValueError
        except (ValueError, IndexError):
            return n + 1
    return steps

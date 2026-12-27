"""Reads the ${{ }} expressions of GitHub Actions, as far as this workshop needs them."""
import fnmatch
import re


class ExpressionError(Exception):
    pass


TOKEN = re.compile(r"\s*(?:('(?:[^']|'')*')|(\d+(?:\.\d+)?)|([A-Za-z_][\w-]*(?:\.[\w*-]+|\[\s*'[^']*'\s*\])*)|(==|!=|&&|\|\||<=|>=|[!<>(),]))")


def evaluate(text, world):
    """The value of one expression. world: a dict of names like 'github.ref', and 'hashFiles' as a function."""
    tokens, i = [], 0
    text = text.strip()
    while i < len(text):
        m = TOKEN.match(text, i)
        if not m:
            raise ExpressionError(f'cannot read {text[i:]!r} in the expression {text!r}.' + (' Text stands in single quotes there.' if '"' in text[i:i + 2] else ''))
        tokens.append(m)
        i = m.end()
    tokens = [('text', m[1][1:-1].replace("''", "'")) if m[1] is not None else ('number', float(m[2])) if m[2] else ('name', re.sub(r"\[\s*'([^']*)'\s*\]", r'.\1', m[3])) if m[3] else ('op', m[4]) for m in tokens]
    place = [0]

    def peek(op=None):
        got = tokens[place[0]] if place[0] < len(tokens) else ('end', '')
        return got == ('op', op) if op else got

    def step():
        place[0] += 1
        return tokens[place[0] - 1]

    def either():
        left = both()
        while peek('||'):
            step()
            right = both()
            left = left if left else right
        return left

    def both():
        left = same()
        while peek('&&'):
            step()
            right = same()
            left = right if left else left
        return left

    def same():
        left = one()
        while peek('==') or peek('!='):
            op = step()[1]
            right = one()
            # GitHub ignores upper and lower case here.
            equal = str(left).lower() == str(right).lower() if isinstance(left, str) and isinstance(right, str) else left == right
            left = equal == (op == '==')
        return left

    def one():
        if peek('!'):
            step()
            return not one()
        if peek('('):
            step()
            got = either()
            if not peek(')'):
                raise ExpressionError(f'a ) is missing in {text!r}.')
            step()
            return got
        kind, v = peek()
        if kind in ('text', 'number'):
            return step()[1]
        if kind != 'name':
            raise ExpressionError(f'the expression {text!r} ends too early.')
        step()
        if peek('('):
            step()
            args = []
            while not peek(')'):
                args.append(either())
                if peek(','):
                    step()
                elif not peek(')'):
                    raise ExpressionError(f'a ) is missing in {text!r}.')
            step()
            return call(v.lower(), args, world, text)
        if v.lower() in ('true', 'false', 'null'):
            return {'true': True, 'false': False, 'null': None}[v.lower()]
        return world.get(v, '')
    got = either()
    if place[0] < len(tokens):
        raise ExpressionError(f'cannot read the whole expression {text!r}.')
    return got


def call(name, args, world, text):
    if name == 'hashfiles':
        return world['hashFiles'](*args)
    if name in ('success', 'always'):
        return True
    if name in ('failure', 'cancelled'):
        return False
    if name == 'startswith':
        return str(args[0]).lower().startswith(str(args[1]).lower())
    if name == 'endswith':
        return str(args[0]).lower().endswith(str(args[1]).lower())
    if name == 'contains':
        return str(args[1]).lower() in str(args[0]).lower()
    if name == 'format':
        return re.sub(r'\{(\d)\}', lambda m: str(args[int(m[1]) + 1]), str(args[0]))
    raise ExpressionError(f'this check does not know the function {name} in {text!r}.')


def fill(text, world):
    """Replace each ${{ }} in a text."""
    def one(m):
        got = evaluate(m[1], world)
        return 'true' if got is True else 'false' if got is False else '' if got is None else str(int(got) if isinstance(got, float) and got == int(got) else got)
    return re.sub(r'\$\{\{(.*?)\}\}', one, str(text), flags=re.S)


def branch_fits(patterns, branch):
    fits = False
    for p in patterns:
        p = str(p)
        if fnmatch.fnmatch(branch, p.lstrip('!')):
            fits = not p.startswith('!')
    return fits

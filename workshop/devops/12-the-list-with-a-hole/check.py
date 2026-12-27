import re
import sys
import textwrap

from hcl import Bag, HclError, Parser, text_of, value


def wrap(text, width=110):
    """Break long lines, and keep the indentation of each."""
    out = []
    for line in text.split('\n'):
        indent = re.match(r'\s*(- )?', line)[0]
        out += textwrap.wrap(line, width, subsequent_indent=' ' * len(indent), break_long_words=False, break_on_hyphens=False) or ['']
    return '\n'.join(out)

# What is in the cloud now, by the address in the state. Somebody changed the harbour by hand.
STATE = {0: ('hollin', 30), 1: ('fern-gate', 30), 2: ('harbour', 365), 3: ('mill', 30)}
STATE_NAMES = {name for name, _ in STATE.values()}
KEEP = {'hollin': 30, 'harbour': 365, 'mill': 30}


def show(key):
    return f'module.office[{key}]' if isinstance(key, int) else f'module.office["{key}"]' if key is not None else 'module.office'


def address(e, line):
    """module.office[2] or module.office["mill"] in a moved block: the key, or None without one."""
    key = None
    if e[0] == 'get' and e[1][0] == 'get':
        if e[2][0] not in ('value', 'text'):
            raise HclError(f'line {line}: an address in a moved block is fixed. Expressions and variables are not allowed there.')
        key, e = value(e[2], {}), e[1]
    if e[0] == 'get' and e[1][0] == 'name' and e[1][2] == 'module' and value(e[2], {}) == 'office':
        return key
    raise HclError(f'line {line}: this address is not an office. It looks like module.office[2] or module.office["mill"], without quotes around the whole.')


def typed(got, kind):
    """What the type of a variable makes of its value: a list becomes a set, optional() fills a gap."""
    if not kind or kind[0] != 'call' or not kind[3]:
        return got
    if kind[2] == 'set' and isinstance(got, list):
        return Bag(got)
    if kind[2] == 'map' and isinstance(got, dict):
        return {k: typed(v, kind[3][0]) for k, v in got.items()}
    if kind[2] == 'object' and isinstance(got, dict) and kind[3][0][0] == 'object':
        out = dict(got)
        for key, inner in kind[3][0][1]:
            if inner[0] == 'call' and inner[2] == 'optional' and out.get(key[1]) is None:
                out[key[1]] = value(inner[3][1], {}) if len(inner[3]) > 1 else None
        return out
    return got


def read(text):
    """(offices as Terraform will know them: key -> (name, days), moves: [(line, from, to)])"""
    body, variables, kinds, local, calls, moves = Parser(text).body(), {}, {}, {}, [], []
    for item in body:
        if item[0] != 'block':
            raise HclError(f'line {item[1]}: {item[2]} stands outside of any block.')
        _, line, kind, labels, inner = item
        attributes = {a[2]: a[3] for a in inner if a[0] == 'attribute'}
        if kind == 'variable':
            kinds[labels[0] if labels else ''] = attributes.get('type')
            variables[labels[0] if labels else ''] = attributes.get('default')
        elif kind == 'locals':
            local |= attributes
        elif kind == 'module':
            calls.append((line, labels, attributes))
        elif kind == 'moved':
            if set(attributes) != {'from', 'to'}:
                raise HclError(f'line {line}: a moved block has exactly two lines, from and to.')
            moves.append((line, address(attributes['from'], line), address(attributes['to'], line)))
        elif kind in ('import', 'removed', 'data', 'resource'):
            raise HclError(f'line {line}: this check does not follow {kind} blocks. You do not need one here.')
        elif kind not in ('terraform', 'provider', 'output', 'check'):
            raise HclError(f'line {line}: Terraform has no block with the name {kind}.')

    def var(name):
        if name not in variables:
            raise HclError(f'there is no variable {name!r}.')
        if variables[name] is None:
            raise HclError(f'the variable {name!r} has no default, and nobody gives it a value here.')
        return typed(value(variables[name], {}), kinds[name])

    def one_local(name):
        if name not in local:
            raise HclError(f'there is no local value {name!r}.')
        return value(local[name], names)
    names = {'var': var, 'local': one_local}

    if [c[1] for c in calls] != [['office']]:
        raise HclError('there should be exactly one module block, with the name "office".')
    line, _, a = calls[0]
    odd = set(a) - {'source', 'count', 'for_each', 'name', 'days', 'providers', 'depends_on'}
    if odd:
        raise HclError(f'line {line}: the module office has no variable {sorted(odd)[0]!r}. Look at office/main.tf.')
    if 'source' not in a or value(a['source'], names).rstrip('/') != './office':
        raise HclError(f'line {line}: the source of the module should be "./office".')
    if 'name' not in a:
        raise HclError(f'line {line}: the module needs a value for "name".')
    if 'count' in a and 'for_each' in a:
        raise HclError(f'line {line}: count and for_each cannot be used together.')

    def office(more):
        days = value(a['days'], names | more) if 'days' in a else 30
        return text_of(value(a['name'], names | more)), 30 if days is None else days
    if 'for_each' in a:
        each = value(a['for_each'], names)
        if isinstance(each, list):
            raise HclError(f'line {line}: Invalid for_each argument. It must be a map or a set of strings, and you gave it a list. toset(...) makes a set of a list.')
        if not isinstance(each, (dict, Bag)):
            raise HclError(f'line {line}: Invalid for_each argument. It must be a map or a set of strings.')
        pairs = each.items() if isinstance(each, dict) else [(x, x) for x in each]
        return {k: office({'each': {'key': k, 'value': v}}) for k, v in sorted(pairs)}, moves
    if 'count' in a:
        return {n: office({'count': {'index': n}}) for n in range(value(a['count'], names))}, moves
    return {None: office({})}, moves


def plan(offices, moves):
    """(lines of the plan, {office: what happens to it})"""
    state = dict(STATE)
    seen = {}
    for line, old, new in moves:
        if old in offices:
            raise HclError(f'line {line}: Moved object still exists. The file still makes {show(old)}, so it cannot move away.')
        if old in seen:
            raise HclError(f'line {line}: {show(old)} moves twice. The other moved block is in line {seen[old]}.')
        if new in [t for n, _, t in moves if n != line]:
            raise HclError(f'line {line}: two things move to {show(new)}.')
        seen[old] = line
    for _, old, new in moves:
        if old in state and new not in state:
            state[new] = state.pop(old)
    lines, fate = [], {}
    add = change = destroy = 0
    for key in sorted(set(state) | set(offices), key=lambda k: (isinstance(k, str), str(k))):
        if key not in offices:
            name = state[key][0]
            lines.append(f'  # {show(key)} will be destroyed        (night-post-{name})')
            fate[name] = 'destroyed'
            destroy += 1
        elif key not in state:
            name = offices[key][0]
            lines.append(f'  # {show(key)} will be created          (night-post-{name})')
            fate.setdefault(name, 'created')
            add += 1
        elif state[key][0] != offices[key][0]:
            lines.append(f'  # {show(key)} must be replaced         (night-post-{state[key][0]} -> night-post-{offices[key][0]} # forces replacement)')
            fate[state[key][0]] = 'destroyed'
            add, destroy = add + 1, destroy + 1
        elif state[key][1] != offices[key][1]:
            lines.append(f'  # {show(key)} will be updated in-place (days: {state[key][1]} -> {offices[key][1]})')
            fate[state[key][0]] = f'changed: letters are kept for {offices[key][1]} days and not for {state[key][1]}'
            change += 1
    return [*lines, f'Offices: {add} to add, {change} to change, {destroy} to destroy.'], fate


def look(text):
    offices, moves = read(text)
    lines, fate = plan(offices, moves)
    say = []
    lost = [n for n in KEEP if fate.get(n) == 'destroyed']
    if lost:
        say.append(f'This plan throws away all letters of {", ".join(lost)}.' + (' New, empty buckets are made for them. That is not the same.' if any(offices[k][0] in lost for k in offices) else ''))
    if 'fern-gate' in [n for n, _ in offices.values()]:
        say.append('Fern Gate is still there. It should close.')
    say += [f'There would be an office {n}, and nobody asked for it.' for n, _ in offices.values() if n not in STATE_NAMES]
    say += [f'{n} would be {f}.' for n, f in fate.items() if n in KEEP and f.startswith('changed')]
    if not say:
        if not isinstance(next(iter(offices)), str):
            say.append('The plan is right today. But offices are still remembered by number, so the next one that closes moves all others again.')
        else:
            # Next year: harbour closes. Only its name in the list `offices` goes away.
            later = next_year(text)
            if later:
                say.append(later)
    if say:
        return ['Your plan:', *lines, '', *say]
    print('Your plan:', *lines, 'Boring. Isolde said yes.', sep='\n')
    return []


def next_year(text):
    """Take each name out of the variable "offices" once, and see whether that is enough."""
    body = Parser(text).body()
    default = next((a[3] for b in body if b[0] == 'block' and b[2] == 'variable' and b[3] == ['offices'] for a in b[4] if a[0] == 'attribute' and a[2] == 'default'), None)
    if default is None or default[0] not in ('list', 'object', 'call'):
        return 'The variable "offices" with the names of the offices is gone. It is the one place to change next year.'
    first = re.search(r'variable\s+"?offices\b', text).start()
    for name in KEEP:
        head, tail = text[:first], text[first:]
        if default[0] == 'object':
            tail = re.sub(rf'(?m)"?\b{name}\b"?\s*[=:]\s*(\{{[^}}]*\}}|[^,\n}}]+),?', '', tail, count=1)
        else:
            tail = re.sub(rf'"{name}"\s*,?', '', tail, count=1)
        try:
            now, _ = read(text)
            offices, _ = read(head + tail)
        except HclError as e:
            return f'Today it works. But next year, when {name} is taken out of "offices", the file breaks: {e}'
        if set(offices) != set(now) - {name}:
            return f'Today it works. But when {name} is taken out of "offices", the module still makes {", ".join(map(str, offices))}.'
    return ''


try:
    with open('task.tf', encoding='utf-8') as f:
        wrong = look(f.read())
except HclError as e:
    wrong = [f'Terraform stops before it makes a plan. {e}']
except (TypeError, ValueError, AttributeError, KeyError, IndexError, StopIteration) as e:
    wrong = [f'The check cannot follow this file: {e}. Is there a value of another kind than expected?']
print(wrap('\n'.join(wrong)))
sys.exit(1 if wrong else 0)

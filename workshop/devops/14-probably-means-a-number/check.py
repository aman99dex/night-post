import re

from promql import Parser, PromError, Store, duration, evaluate
from yamlread import items, load, run, table

MINUTE, STEP = 60, 30


class Stop(Exception):
    pass


def rules_of(text):
    """[(kind, name, expression, seconds of `for`, labels)] in the order of the file."""
    out = []
    file = table(load(text))
    if set(file) != {'groups'}:
        raise Stop('A rule file has one key at the top, groups.')
    for group in items(file['groups']):
        if not table(group).get('name'):
            raise Stop('Every group needs a name.')
        for rule in items(group.get('rules')):
            rule = table(rule)
            kind = 'alert' if 'alert' in rule else 'record'
            name = str(rule.get(kind))
            odd = set(rule) - {'alert', 'record', 'expr', 'for', 'keep_firing_for', 'labels', 'annotations'}
            if odd:
                raise Stop(f'{name}: a rule has no key {sorted(odd)[0]!r}.')
            if 'expr' not in rule or kind not in rule:
                raise Stop('Every rule needs `expr`, and either `record` or `alert`.')
            if kind == 'record' and not re.fullmatch(r'[a-zA-Z_:][\w:]*', name):
                raise Stop(f'{name!r} cannot be the name of a recorded metric. Letters, digits, _ and : are allowed.')
            if kind == 'record' and ('for' in rule or 'annotations' in rule):
                raise Stop(f'{name}: only an alert can have `for` and annotations.')
            if 'keep_firing_for' in rule:
                raise Stop('keep_firing_for keeps the bell ringing after the repair. Take it out here.')
            try:
                parsed = Parser(str(rule['expr'])).whole()
                wait = duration(rule['for']) if 'for' in rule else 0
            except PromError as e:
                raise Stop(f'{name}: {e}') from None
            if Parser.kind(parsed) != 'vector':
                raise Stop(f'{name}: the expression gives {"a range" if Parser.kind(parsed) == "range" else "a plain number"}, and a rule needs series.')
            out.append((kind, name, parsed, wait, table(rule.get('labels'))))
    if not any(k == 'alert' and n == 'LettersBurning' for k, n, *_ in out):
        raise Stop('There is no alert with the name LettersBurning.')
    for k, n, _, _, labels in out:
        if n == 'LettersBurning' and labels.get('severity') != 'page':
            raise Stop('LettersBurning needs the label severity: page. Otherwise nobody is woken.')
    return out


# Requests in one second. The instance b is small.
DOORS = [('letters', 'a', 49.5), ('letters', 'b', 0.5), ('stamps', 'c', 20.0)]


def night(rules, minutes, failing, restart=None):
    """Play a night. failing(job, instance, minute) is the share of failed requests. Returns [(minute, ringing, note)]."""
    store, count, active, rings = Store(), {}, {}, []
    for step in range(minutes * MINUTE // STEP + 1):
        t = step * STEP
        for job, instance, speed in DOORS:
            bad = failing(job, instance, t / MINUTE)
            for status, share in [('200', 1 - bad), ('500', bad * 0.7), ('503', bad * 0.3)]:
                key = job, instance, status
                if t / MINUTE == restart and instance == 'a':
                    count[key] = 0
                count[key] = count.get(key, 0) + speed * STEP * share
                store.add({'__name__': 'http_requests_total', 'job': job, 'instance': instance, 'status': status}, t, count[key])
        ringing = False
        for n, (kind, name, expr, wait, labels) in enumerate(rules):
            try:
                got = evaluate(expr, store, t)
            except PromError as e:
                raise Stop(f'{name}: {e}') from None
            if kind == 'record':
                seen = set()
                for have, v in got:
                    new = {**{k: x for k, x in have.items() if k != '__name__'}, **{k: str(x) for k, x in labels.items()}, '__name__': name}
                    if frozenset(new.items()) in seen:
                        raise Stop(f'{name}: the rule makes the same series twice.')
                    seen.add(frozenset(new.items()))
                    store.add(new, t, v)
                continue
            now = {(n, frozenset(have.items())) for have, _ in got}
            for key in [k for k in active if k[0] == n and k not in now]:
                del active[key]
            for key in now:
                active.setdefault(key, t)
                if name == 'LettersBurning' and t - active[key] >= wait:
                    ringing = True
        rings.append((t / MINUTE, ringing))
    return rings


def share(bad, start=75, end=10**6, job='letters', instance=None):
    """This share of the requests fails between two minutes. Outside of that, 5 in 10,000 of the letters."""
    def failing(j, i, minute):
        if j == job and instance in (None, i) and start <= minute < end:
            return bad
        return 0.0005 if j == 'letters' else 0.0
    return failing


def first(rings, after):
    return next((m for m, on in rings if on and m >= after), None)


def check(text):
    rules = rules_of(text)
    silent = [
        ('A quiet night. 5 in 10,000 requests fail, and one program is restarted.', 100, share(0.0005), 80, 'The promise allows 10 in 10,000. Agnes was woken for nothing.'),
        ('20 in 100 requests fail, but only for 2 minutes.', 100, share(0.2, 75, 77), None, 'After 2 minutes everything was fine again. Agnes stood in the cold and looked at a green lamp. Did it matter, over a whole hour?'),
        ('The smallest instance fails always. That is 1 in 100 of all requests.', 150, share(1.0, 75, instance='b'), None, 'That is a burn rate of 10. It needs a look tomorrow, not tonight. Add up the requests of all instances first, and then divide once.'),
        ('The letters are fine. The job "stamps" fails.', 100, share(0.5, 75, job='stamps'), None, 'Nobody promised anything about the stamps here.'),
    ]
    for what, minutes, failing, restart, why in silent:
        at = first(night(rules, minutes, failing, restart), 0)
        if at is not None:
            return [what, f'  The bell rings after {at:.0f} minutes. {why}' if what[0] != '2' else f'  The bell rings, {at - 75:.0f} minutes after the trouble has begun. {why}'] + (['  It rings although only a few requests fail. So what does the expression divide by what?'] if what[0] == 'A' else [])
    for what, bad, end, limit in [('3 in 100 requests fail, and it does not stop.', 0.03, 135, 45), ('Everything fails.', 1.0, 85, 5)]:
        rings = night(rules, end + 12, share(bad, 75, end))
        at = first(rings, 75)
        if at is None or at > 75 + limit:
            return [what, '  The bell never rings. The numbers in your comparison: is 0.0144 a share, and 14.4 a speed?' if at is None else f'  The bell rings after {at - 75:.0f} minutes. Agnes needs it within {limit}.' + (' A long `for:` adds to the time that the windows need already.' if any(w >= 120 for _, n, _, w, _ in rules if n == 'LettersBurning') else '')]
        if any(on for m, on in rings if m >= end + 10):
            return [what, f'  It is repaired after {end - 75} minutes. 10 minutes later the bell still rings. The hour behind you still looks bad, but is it still happening?']
    print('Seven nights, and the bell rang on the two that mattered. Agnes says it will probably stay that way, 99.9%.')
    return []


def careful(text):
    try:
        return check(text)
    except Stop as e:
        return [str(e)]


run(careful, 'task.yml')

import re

from yamlread import dig, items, load, run, table

CONDITIONS = ('service_started', 'service_healthy', 'service_completed_successfully')
KEYS = {'test', 'interval', 'timeout', 'retries', 'start_period', 'start_interval', 'disable'}
NEVER = float('inf')


class Stop(Exception):
    pass


def seconds(value, other):
    if value is None:
        return other
    parts = re.findall(r'(\d+(?:\.\d+)?)(ms|us|h|m|s)', str(value))
    if not parts or ''.join(a + b for a, b in parts) != str(value):
        raise Stop(f'{value!r} is not a time for Compose. Write it like 5s or 1m30s.')
    return sum(float(n) * {'h': 3600, 'm': 60, 's': 1, 'ms': 0.001, 'us': 0.000001}[u] for n, u in parts)


def waits(name, service):
    """{other service: condition}"""
    raw = service.get('depends_on')
    if isinstance(raw, dict):
        out = {k: table(v).get('condition') for k, v in raw.items()}
        for other, condition in out.items():
            if condition not in CONDITIONS:
                raise Stop(f'{name} waits for {other} with the condition {condition!r}. Compose knows: {", ".join(CONDITIONS)}.')
        return out
    return {str(k): 'service_started' for k in items(raw)}


def health(name, service):
    """None without a health check, else (works, interval, retries, start_period, start_interval, why not)."""
    check = service.get('healthcheck')
    if not isinstance(check, dict) or check.get('disable') is True:
        return None
    odd = set(check) - KEYS
    if odd:
        raise Stop(f'The healthcheck of {name} has a key {sorted(odd)[0]!r}, which Compose does not know. It knows: {", ".join(sorted(KEYS))}.')
    test = check.get('test')
    if isinstance(test, list):
        test = [str(t) for t in test]
        if not test or test[0] not in ('CMD', 'CMD-SHELL', 'NONE'):
            raise Stop(f'The test of {name} is a list, so its first item must be "CMD" or "CMD-SHELL". It is {test[:1]}.')
        if test[0] == 'NONE':
            return None
        shell, words = test[0] == 'CMD-SHELL', ' '.join(test[1:])
    elif isinstance(test, str):
        shell, words = True, test
    else:
        raise Stop(f'The healthcheck of {name} has no test.')
    why = ''
    if re.search(r'(?<!\$)\$\{?\w', words):
        why = 'Compose replaces $NAME itself, with a value from your computer. For a variable inside the container write $$NAME.'
    elif '$$' in words and not shell:
        why = 'The list form with "CMD" has no shell, so nobody replaces the variable. Use "CMD-SHELL", or write the value.'
    elif re.fullmatch(r'\s*sleep .*', words):
        raise Stop(f'The health check of {name} is only a sleep. That is a guess about time again, and nobody asks {name} how it is.')
    elif re.search(r'\|\|\s*(true|exit 0)|;\s*(true|exit 0)\s*$', words) or re.fullmatch(r'\s*(true|exit 0|echo .*)\s*', words):
        why = 'LIES'
    elif name == 'db':
        if not re.search(r'\bpg_isready\b|\bpsql\b', words):
            why = f'`{words}` does not ask PostgreSQL. The image has pg_isready for that.'
        elif 'psql' in words and not re.search(r'(-U|--username)[ =]?', words):
            why = 'psql without -U asks for a user "root", and this database has only the user "ledger".'
    elif name == 'api':
        if re.search(r'\b(curl|wget|nc)\b', words):
            why = f'The image ledger has no {re.search(r"curl|wget|nc", words)[0]}. The test cannot even start, so the api never becomes healthy.'
        elif not re.search(r'python3? .*health\.py|urlopen.*8080|8080.*urlopen|HTTPConnection.*8080', words):
            why = f'`{words}` does not ask the api. Inside the image there is `python health.py`.'
    retries = check.get('retries', 3)
    return why, seconds(check.get('interval'), 30), int(retries) or 3, seconds(check.get('start_period'), 0), seconds(check.get('start_interval'), 5)


def becomes_healthy(ready, probe):
    """(seconds until docker calls the container healthy, or NEVER; seconds until it gives up)"""
    why, interval, retries, start_period, start_interval = probe
    t = failed = 0
    if why and why != 'LIES':
        ready = NEVER
    while t < 600:
        t += max(start_interval if t < start_period else interval, 0.1)
        if t >= ready or why == 'LIES':
            return t, NEVER
        if t > start_period:
            failed += 1
            if failed >= retries:
                return NEVER, t
    return NEVER, t


def evening(services, db_needs):
    """Play one evening. Returns (did everybody live, lines of the story)."""
    story, done, state = [], {}, {}  # state: name -> dict(start, answers, ends)

    def visit(name, way=()):
        if name in way:
            raise Stop('Everybody waits for somebody else: ' + ' -> '.join([*way[way.index(name):], name]) + '. Nobody can start.')
        if name in done:
            return done[name]
        service, start = services[name], 0
        for other, condition in waits(name, service).items():
            if other not in services:
                raise Stop(f'{name} waits for {other}, and there is no service with that name.')
            if not visit(other, (*way, name)):
                done[name] = False
                return False
            there = state[other]
            if condition == 'service_started':
                start = max(start, there['start'])
            elif condition == 'service_completed_successfully':
                if other != 'migrate' or service_restarts(services[other]):
                    story.append((NEVER, f'{name} never starts: it waits for the end of {other}, and {other} ' + ('never ends. It is a server.' if other != 'migrate' else f'is started again after each end, because of restart: {services[other]["restart"]}.')))
                    done[name] = False
                    return False
                start = max(start, there['ends'])
            else:
                probe = health(other, services[other])
                if probe is None:
                    raise Stop(f'{name} waits until {other} is healthy, but {other} has no healthcheck, so nobody measures it.')
                if other == 'migrate':
                    raise Stop(f'{name} waits until migrate is healthy. migrate is no server, it does its work and ends. There is a condition for that.')
                after, gave_up = becomes_healthy(there['answers'] - there['start'], probe)
                if after == NEVER:
                    story.append((there['start'] + gave_up, f'{other} becomes "unhealthy", and compose gives up. ' + (probe[0] if probe[0] else f'It needs {db_needs if other == "db" else 3} seconds to answer, and the health check has lost its patience before that.')))
                    done[name] = False
                    return False
                start = max(start, there['start'] + after)
        words = service.get('command'), service.get('entrypoint')
        nap = re.search(r'sleep\W+(\d+)', str(words))
        at, me = start + (int(nap[1]) if nap else 0), dict(start=start)
        need = {'migrate': [('db', 'answers')], 'api': [('db', 'answers'), ('migrate', 'ends')], 'desk': [('api', 'answers')]}.get(name, [])
        for other, what in need:
            visit(other, (*way, name)) if other not in done else None
            if done.get(other) is False:
                done[name] = False
                return False
            if state[other][what] > at:
                lack = {'db': 'the database does not answer yet', 'migrate': 'the tables are not finished', 'api': 'the api does not answer yet'}[other]
                story.append((at, f'{name} starts and crashes: {lack}' + (f' ({nap[0]} was a guess)' if nap else '')))
                done[name] = False
                return False
        me['answers'] = at + {'db': db_needs, 'api': 3}.get(name, 0)
        me['ends'] = at + 4 if name == 'migrate' else NEVER
        story.append((at, f'{name} starts'))
        if name == 'db':
            story.append((me['answers'], 'db answers'))
        elif name == 'migrate':
            story.append((me['ends'], 'migrate has made the tables and ends'))
        elif name == 'api':
            story.append((me['answers'], 'api answers'))
        state[name], done[name] = me, True
        return True

    fine = all([visit(n) for n in ('db', 'migrate', 'api', 'desk')])
    story = list(dict.fromkeys(story))
    order = sorted(range(len(story)), key=lambda i: (story[i][0], i))
    return fine, [(f'  {story[i][0]:5.0f} s  ' if story[i][0] < NEVER else '      ...  ') + story[i][1] for i in order]


def service_restarts(service):
    return service.get('restart') in ('always', 'unless-stopped')


def check(text):
    file = load(text)
    services = table(dig(file, 'services'))
    for name in ('db', 'migrate', 'api', 'desk'):
        if not isinstance(services.get(name), dict):
            return [f'The service {name} is gone.']
    mounts = [m if isinstance(m, str) else f'{table(m).get("source")}:{table(m).get("target")}' for m in items(services['db'].get('volumes'))]
    if 'books:/var/lib/postgresql' not in [re.sub(':rw$', '', m).rstrip('/') for m in mounts] or 'books' not in table(file.get('volumes')):
        return ['The volume "books" of db is gone. Without it, all books are lost with the container.']
    try:
        for what, needs in [('A normal evening. db needs 8 seconds before it answers.', 8), ('After a power cut. db needs 45 seconds before it answers.', 45)]:
            fine, story = evening(services, needs)
            if not fine:
                return [what, *story]
            last = story
        for name in ('db', 'api'):
            if (health(name, services[name]) or ('',))[0] == 'LIES':
                return [f'The health check of {name} always says yes. It only looks as if somebody measures.']
    except Stop as e:
        return [str(e)]
    if any(re.search(r'sleep\W+\d', str(s.get('command'))) for s in services.values()):
        return ['It works on both evenings, but there is still a sleep in a command. Health is measured now, so take the guess away.']
    print('After a power cut:', *last, 'Corvin typed it once.', sep='\n')
    return []


run(check, 'task.yml')

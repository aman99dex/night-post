import math
import re

from yamlread import dig, items, load, run, table

BOOT, WORST, USUAL, LONGEST, NEWS, NEED = 35, 400, 250, 40, 5, 4
UNITS = {'': 1, 'm': 0.001, 'k': 1e3, 'M': 1e6, 'G': 1e9, 'T': 1e12, 'Ki': 2**10, 'Mi': 2**20, 'Gi': 2**30, 'Ti': 2**40}


class Stop(Exception):
    pass


def amount(value, what):
    """A quantity of Kubernetes as a number: 500m, 0.5, 256Mi, 1Gi."""
    m = re.fullmatch(r'(\d+(?:\.\d+)?)(m|[KMGT]i|[kMGT])?', str(value))
    if not m:
        raise Stop(f'{what}: {value!r} is not a quantity of Kubernetes. Write 500m or 0.5 for CPU, and 256Mi for memory.')
    return float(m[1]) * UNITS[m[2] or '']


def whole(value, what):
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        raise Stop(f'{what} must be a whole number, and it is {value!r}.')
    return value


def share(value, of, up, what):
    """maxSurge and maxUnavailable: a number, or a percentage that is rounded up or down."""
    if isinstance(value, str) and re.fullmatch(r'\d+%', value):
        part = of * int(value[:-1]) / 100
        return math.ceil(part) if up else math.floor(part)
    return whole(value, what)


def probe_of(container, kind):
    """None, or dict(path, delay, period, failures)."""
    probe = container.get(kind)
    if probe is None:
        return None
    if not isinstance(probe, dict):
        raise Stop(f'{kind} should be a mapping with httpGet in it.')
    get = probe.get('httpGet')
    if not isinstance(get, dict):
        if isinstance(probe.get('tcpSocket'), dict):
            get = {'port': probe['tcpSocket'].get('port'), 'path': '/healthz'}
        else:
            raise Stop(f'{kind} has no httpGet. The program answers GET /healthz and GET /ready.')
    port = next((table(p).get('containerPort') for p in items(container.get('ports')) if table(p).get('name') == get.get('port')), get.get('port'))
    if port != 8080:
        raise Stop(f'{kind} asks at port {get.get("port")!r}. The program listens on 8080, and that port has the name http.')
    path = get.get('path', '/')
    if path not in ('/healthz', '/ready'):
        raise Stop(f'{kind} asks for {path}, and the program answers only /healthz and /ready.')
    return dict(path=path, delay=whole(probe.get('initialDelaySeconds', 0), f'{kind}.initialDelaySeconds'), period=max(1, whole(probe.get('periodSeconds', 10), f'{kind}.periodSeconds')), failures=max(1, whole(probe.get('failureThreshold', 3), f'{kind}.failureThreshold')))


def patience(p):
    """Seconds from the start of the container until this probe has failed too often."""
    return p['delay'] + p['period'] * (p['failures'] - 1)


def night(d):
    """Plays the night. Returns the problems in the order in which they happen."""
    problems, spec = [], table(d.get('spec'))
    pod = table(dig(spec, 'template', 'spec'))
    c = next((x for x in items(pod.get('containers')) if table(x).get('name') == 'lamps'), None)
    if spec.get('replicas') != NEED or not c or dig(spec, 'selector', 'matchLabels') != {'app': 'lamps'} or dig(spec, 'template', 'metadata', 'labels', 'app') != 'lamps' or dig(d, 'metadata', 'name') != 'lamps':
        raise Stop('The name, the 4 replicas, the labels and the container "lamps" should stay as they were.')

    requests, limits = table(dig(c, 'resources', 'requests')), table(dig(c, 'resources', 'limits'))
    cpu_limit = amount(limits['cpu'], 'limits.cpu') if 'cpu' in limits else None
    mem_limit = amount(limits['memory'], 'limits.memory') / 2**20 if 'memory' in limits else None
    # Without a request, Kubernetes takes the limit as the request.
    cpu = amount(requests.get('cpu', limits.get('cpu', 0)), 'requests.cpu')
    mem = amount(requests.get('memory', limits.get('memory', 0)), 'requests.memory') / 2**20
    for name, value, top in [('cpu', cpu, cpu_limit), ('memory', mem, mem_limit)]:
        if top is not None and value > top:
            raise Stop(f'The Deployment is invalid: requests.{name} is higher than limits.{name}.')
    if mem and mem < 1:
        raise Stop(f'requests.memory is {requests.get("memory", limits.get("memory"))}. That is less than one Mi. The m means "thousandth", also for memory. You want Mi.')
    if mem_limit is not None and mem_limit < 1:
        raise Stop(f'limits.memory is {limits["memory"]}, which is almost nothing. You want Mi.')

    boot = BOOT / min(1, cpu_limit) if cpu_limit else BOOT
    startup, readiness, liveness = (probe_of(c, k) for k in ('startupProbe', 'readinessProbe', 'livenessProbe'))
    slow = f' (the CPU limit makes the start {boot:.0f} seconds long)' if boot > BOOT else ''
    if startup and patience(startup) < boot:
        problems.append(f'The start: the startup probe gives up after about {patience(startup)} seconds, and the program needs {boot:.0f}{slow}. The pod is started again and again.')
    elif liveness and not startup and patience(liveness) < boot:
        problems.append(f'The start: the liveness probe kills the pod after about {patience(liveness)} seconds, and the program needs {boot:.0f}{slow} until it listens. The pod is started again and again. A startupProbe keeps the other probes quiet until the program is up.')
    elif startup and startup['path'] == '/ready' and patience(startup) < boot + 60:
        problems.append('A start while the database is away: the startup probe asks /ready, so it fails until the database is back, and the pod is killed in between. Let it ask /healthz.')
    if not liveness:
        problems.append('A program that hangs is never started again, because there is no livenessProbe.')

    strategy = table(spec.get('strategy'))
    if strategy.get('type', 'RollingUpdate') == 'Recreate':
        problems.append('The new version: Recreate stops all four pods, and only then starts new ones. Nobody answers for more than half a minute.')
        surge = 0
    else:
        rolling = table(strategy.get('rollingUpdate'))
        surge = share(rolling.get('maxSurge', '25%'), NEED, True, 'maxSurge')
        missing = share(rolling.get('maxUnavailable', '25%'), NEED, False, 'maxUnavailable')
        if not surge and not missing:
            raise Stop('The Deployment is invalid: maxSurge and maxUnavailable may not both be 0. Then nothing could ever move.')
        if missing:
            said = 'maxUnavailable is not set, and the default of 25% means' if 'maxUnavailable' not in rolling else f'maxUnavailable: {rolling["maxUnavailable"]} means'
            problems.append(f'The new version: {said} {missing} of 4 pods may be missing during the update. At night all 4 are needed.')
    if not readiness and not startup:
        problems.append(f'The new version: there is no readinessProbe. A new pod counts as ready in its first second, gets requests, and listens only {boot:.0f} seconds later. Old pods are stopped too early for the same reason.')
    elif not readiness:
        problems.append('After the start nobody asks any more whether a pod can take requests, because there is no readinessProbe. A pod that is too busy or has lost its way still gets the next request.')

    hook = table(dig(c, 'lifecycle', 'preStop'))
    nap = 0
    if isinstance(hook.get('sleep'), dict):
        nap = whole(hook['sleep'].get('seconds'), 'preStop.sleep.seconds')
    elif isinstance(hook.get('exec'), dict):
        m = re.search(r'sleep\s+(\d+)', ' '.join(str(x) for x in items(hook['exec'].get('command'))))
        nap = int(m[1]) if m else 0
    if 'terminationGracePeriodSeconds' in table(c):
        problems.append('terminationGracePeriodSeconds stands in the container. It belongs to the pod, one level higher, next to `containers`.')
    grace = whole(pod.get('terminationGracePeriodSeconds', 30), 'terminationGracePeriodSeconds')
    if nap < NEWS:
        problems.append(f'The goodbye of an old pod: it gets SIGTERM and stops listening, but for up to {NEWS} seconds others still send requests to it. ' + ('There is no preStop hook that waits a moment.' if not nap else f'The preStop hook waits only {nap} seconds.'))
    if grace < nap + LONGEST:
        problems.append(f'The goodbye of an old pod: a request can take {LONGEST} seconds' + (f' and the preStop hook takes {nap} more' if nap else '') + f', but after {grace} seconds the pod is killed. The time of the hook counts too.')

    if not mem:
        problems.append('Space: there is no request for memory. The scheduler thinks the pod needs nothing, packs the node too full, and this pod is among the first to be killed.')
    elif mem < USUAL:
        problems.append(f'Space: requests.memory is {mem:.0f} Mi, but on most days the pod uses {USUAL} Mi. The node promises memory that it does not have.')
    if mem_limit is None:
        problems.append('Space: there is no limit for memory. One pod with a leak can eat the whole node.')
    elif mem_limit < WORST:
        problems.append(f'The worst hour: the pod needs {WORST} Mi, the limit is {mem_limit:.0f} Mi. The kernel kills it (OOMKilled), just when it has most to do.')
    if not cpu:
        problems.append('Space: there is no request for CPU. When the node is busy, this pod gets what is left over, which can be nothing.')
    elif cpu < 0.2:
        problems.append(f'Space: requests.cpu is {cpu * 1000:.0f}m, but each pod uses about 200m all the time.')
    pods = NEED + surge
    if cpu * pods > 3 + 1e-9 or mem * pods > 3 * 1024 + 1e-6:
        problems.append(f'The new version: during the update there are {pods} pods. Together they ask for {cpu * pods:.1f} CPU and {mem * pods / 1024:.1f} Gi, and there is space for 3 CPU and 3 Gi. The new pod stays Pending, and the update never moves.')
    if liveness and liveness['path'] == '/ready' and liveness['period'] * liveness['failures'] < 70:
        problems.append('The database is away for a minute: the liveness probe asks /ready, so Kubernetes restarts all four pods at the same time. That does not bring the database back. When it is back, nobody is there.')
    return problems


def check(text):
    d = load(text)
    if table(d).get('kind') != 'Deployment':
        return ['There should be one Deployment in this file.']
    try:
        problems = night(d)
    except Stop as e:
        return [str(e)]
    if not problems:
        print('The night: one start, one new version, one minute without the database. Ships without an answer: 0. Nell counted twice.')
        return []
    more = len(problems) - 3
    return ['- ' + p for p in problems[:3]] + ([f'- and {more} more, but these first.'] if more > 0 else [])


run(check, 'task.yml')

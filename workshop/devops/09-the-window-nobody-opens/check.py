from yamlread import dig, items, load_all, run, table

LISTENS, SELECTORS = 8080, {'stamp-desk': {'app': 'stamp-desk'}, 'stamp-printer': {'app': 'stamp-printer'}}


def port_number(value, container):
    """A port can be a number or the name of a port of the container. None when the name is unknown."""
    if isinstance(value, int) and not isinstance(value, bool):
        return value
    return next((p.get('containerPort') for p in items(container.get('ports')) if table(p).get('name') == value), None)


def ready(container, listens):
    """(is the pod ready, why not)"""
    probe = container.get('readinessProbe')
    if not isinstance(probe, dict):
        return True, ''
    if isinstance(probe.get('tcpSocket'), dict):
        where, path = probe['tcpSocket'], None
    elif isinstance(probe.get('httpGet'), dict):
        where, path = probe['httpGet'], probe['httpGet'].get('path', '/')
    else:
        return False, 'the readiness probe has no httpGet and no tcpSocket'
    port = port_number(where.get('port'), container)
    if port is None:
        return False, f'the readiness probe asks at port {where.get("port")!r}, and the container has no port with that name'
    if port != listens:
        return False, f'Readiness probe failed: dial tcp 10.1.0.17:{port}: connect: connection refused'
    if path not in (None, '/healthz'):
        return False, f'Readiness probe failed: GET {path}: 404 Not Found'
    return True, ''


def check(text):
    docs = load_all(text)
    deployments = {dig(d, 'metadata', 'name'): d for d in docs if table(d).get('kind') == 'Deployment'}
    services = {dig(d, 'metadata', 'name'): d for d in docs if table(d).get('kind') == 'Service'}
    for name, selector in SELECTORS.items():
        d = deployments.get(name)
        if not d:
            return [f'The Deployment {name} is gone.']
        if dig(d, 'spec', 'selector', 'matchLabels') != selector:
            return [f'The Deployment "{name}" is invalid: spec.selector: field is immutable.', 'It runs already. Change something else.']
        labels = table(dig(d, 'spec', 'template', 'metadata', 'labels'))
        if any(labels.get(k) != v for k, v in selector.items()):
            return [f'The Deployment "{name}" is invalid: its selector does not match the labels of its own pods.']
        if not dig(d, 'spec', 'template', 'spec', 'containers', 0, 'image'):
            return [f'The Deployment {name} has no container any more.']
    if 'stamp-desk' not in services:
        return ['The Service stamp-desk is gone. Everybody calls it by that name.']
    service = services['stamp-desk']
    selector = table(dig(service, 'spec', 'selector'))
    if not selector:
        return ['The Service has no selector, so Kubernetes finds no pods for it.']
    ports = [p for p in items(dig(service, 'spec', 'ports')) if isinstance(p, dict)]
    port = next((p for p in ports if p.get('port') == 80), None)
    if not port:
        return ['The Service has no port 80 any more. All callers use http://stamp-desk/, and that is port 80.']

    pods, endpoints, why, strangers = [], [], '', []
    for name, d in deployments.items():
        labels = table(dig(d, 'spec', 'template', 'metadata', 'labels'))
        container = table(dig(d, 'spec', 'template', 'spec', 'containers', 0))
        fits = all(labels.get(k) == v for k, v in selector.items())
        ok, reason = ready(container, LISTENS if name == 'stamp-desk' else None)
        shown = ','.join(f'{k}={v}' for k, v in labels.items())
        for n in range(dig(d, 'spec', 'replicas') if isinstance(dig(d, 'spec', 'replicas'), int) else 1):
            pods.append(f'  {name + "-" + "7f9c4"[n % 5] + "x2":20} {"1/1" if ok else "0/1"}   Running   {shown}')
            if fits:
                endpoints.append((name, ok, container))
        if fits and name != 'stamp-desk':
            strangers.append(name)
        if name == 'stamp-desk':
            why = reason
    look = ['  NAME                 READY STATUS    LABELS', *pods]
    chosen = ', '.join(f'{k}={v}' for k, v in selector.items())
    if not endpoints:
        return ['$ kubectl get endpointslices', '  The Service stamp-desk has no endpoints: no pod has the labels it looks for.', f'$ kubectl get pods --show-labels     (the Service looks for {chosen})', *look]
    if strangers:
        by_name = isinstance(port.get('targetPort'), str)
        return [f'The Service looks for {chosen}. That finds pods of {" and ".join(strangers)} too.',
                'Only the name of the port keeps requests away from them. The day the printer gets a port with that name, it gets letters it cannot read.' if by_name
                else 'Every request that lands there is refused, because nobody listens. Two of five callers go home without stamps.', '$ kubectl get pods --show-labels', *look]
    if not any(ok for _, ok, _ in endpoints):
        return ['The labels fit now. But the pods are not ready, and a Service leaves out pods that are not ready.', '$ kubectl get pods --show-labels', *look, '$ kubectl describe pod', f'  Warning  Unhealthy  {why}']
    target = port.get('targetPort', 80)
    number = port_number(target, endpoints[0][2])
    if number is None:
        names = [str(table(p).get('name')) for p in items(endpoints[0][2].get('ports'))]
        return ['The labels fit, and the pods are ready. But the Service still has no address to send to.', f'It wants the port with the name {target!r}. The container has: {", ".join(names) or "no named port"}.']
    if number != LISTENS:
        return ['$ curl http://stamp-desk/', f'  Connection refused. The Service sends to port {number} of the pod, and the program listens on {LISTENS}.']
    if port.get('protocol', 'TCP') != 'TCP':
        return [f'HTTP needs TCP, and the port of the Service says {port["protocol"]}.']
    if not isinstance(dig(deployments['stamp-desk'], 'spec', 'template', 'spec', 'containers', 0, 'readinessProbe'), dict):
        return ['It works, because you took the readiness probe away. Now a pod gets requests from its first second on, before the program listens. Put the probe back, with the right port.']
    print('$ curl http://stamp-desk/\n  200 OK: 1 stamp, 2 stamps, 3 stamps')
    return []


run(check, 'task.yml')

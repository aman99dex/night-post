import http.client
import json
import os
import random
import socketserver
import sys
import threading
import time
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from checker import done, explain, load, need, step

# Quiet servers: no access log, and errors inside a handler are kept for the message.
crashes = []
BaseHTTPRequestHandler.log_message = lambda *args: None
BaseHTTPRequestHandler.disable_nagle_algorithm = True  # or Windows holds the second half of an answer back for a moment
socketserver.BaseServer.handle_error = lambda self, request, address: crashes.append(explain(sys.exception()))
os.environ['no_proxy'] = os.environ['NO_PROXY'] = '127.0.0.1'  # a proxy of the player has no business here
task = load()


@contextmanager
def running(server):
    threading.Thread(target=server.serve_forever, args=(0.01,), daemon=True).start()
    try:
        yield server.server_address[1]
    finally:
        server.shutdown()
        server.server_close()


def call(port, method, path, body=None, headers=None, what=None):
    """One request: (status, answer as Python values)."""
    what = what or f'{method} {path}'
    crashes.clear()
    line = http.client.HTTPConnection('127.0.0.1', port, timeout=4)
    try:
        if isinstance(body, dict):
            body = json.dumps(body)
        line.request(method, path, body, headers or {})
        answer = line.getresponse()
        text = answer.read()
    except TimeoutError:
        need(False, f'{what}: no answer came')
    except (OSError, http.client.HTTPException):
        need(False, f'{what}: the server closed the line without an answer.' + (' In the handler:\n' + crashes[0] if crashes else ''))
    finally:
        line.close()
    try:
        return answer.status, json.loads(text)
    except ValueError:
        need(False, f'{what}: the answer has the status {answer.status}, and its body is not JSON: {text[:80]!r}')


def error(port, status, *request, what, headers=None):
    got, data = call(port, *request, headers=headers, what=what)
    need(got == status, f'{what}: the status is {got}, expected {status}')
    need(isinstance(data, dict) and data.get('error'), f'{what}: the body should be {{"error": "..."}}, but it is {data}')


HELLO = {'to': 'Nell', 'text': 'Hello'}


@step('server: a letter is stored and read')
def _():
    with running(task.make_server()) as port:
        got = call(port, 'POST', '/letters', HELLO)
        need(got == (201, {'id': 1, **HELLO}), f'POST /letters gave {got}')
        got = call(port, 'POST', '/letters', {'to': 'Zoë', 'text': 'Grüße'})
        need(got == (201, {'id': 2, 'to': 'Zoë', 'text': 'Grüße'}), f'the second POST /letters gave {got}')
        got = call(port, 'GET', '/letters/1')
        need(got == (200, {'id': 1, **HELLO}), f'GET /letters/1 gave {got}')


@step('server: every server has its own letters')
def _():
    with running(task.make_server()) as port:
        error(port, 404, 'GET', '/letters/1', what='GET /letters/1 on a new, empty server')


@step('server: bad requests get an answer')
def _():
    with running(task.make_server()) as port:
        for body in ('hello', '[1, 2]', '{"to": "Nell"}', '{"to": 7, "text": "Hello"}', '{"to": "", "text": "Hello"}', '{"to": "Nell", "text": null}', b'\xff\xfe', ''):
            error(port, 400, 'POST', '/letters', body, what=f'POST /letters with the body {body!r}')
        for path in ('/', '/letters/99', '/letters/abc', '/letters/0', '/letters/-1', '/lettersabc', '/parcels/1'):
            error(port, 404, 'GET', path, what=f'GET {path}')
        error(port, 404, 'POST', '/parcels', None, what='POST /parcels')
        error(port, 413, 'POST', '/letters', None, headers={'Content-Length': '10000000'}, what='POST /letters that announces 10 MB and sends nothing yet')
        got = call(port, 'POST', '/letters', HELLO)
        need(got == (201, {'id': 1, **HELLO}), f'after some bad requests, a good one gave {got}. The bad ones must not use up ids')


@step('server: letters of one person')
def _():
    with running(task.make_server()) as port:
        for to in ('Nell', 'Bram & Sons', 'Nell'):
            call(port, 'POST', '/letters', {'to': to, 'text': 'x'})
        for path, want in (('/letters?to=Nell', [1, 3]), ('/letters?to=Bram%20%26%20Sons', [2]), ('/letters?to=Pim', []), ('/letters', [1, 2, 3])):
            status, data = call(port, 'GET', path)
            need(status == 200 and isinstance(data, dict) and isinstance(data.get('letters'), list), f'GET {path} gave {status} and {data}')
            ids = [letter['id'] for letter in data['letters']]
            need(ids == want, f'GET {path} gave the letters {ids}, expected {want}')


@step('server: the same key does not store twice')
def _():
    with running(task.make_server()) as port:
        first = call(port, 'POST', '/letters', HELLO, {'Idempotency-Key': 'k-1'})
        again = call(port, 'POST', '/letters', HELLO, {'Idempotency-Key': 'k-1'})
        need(first == again == (201, {'id': 1, **HELLO}), f'the same key was sent twice. The answers are {first} and {again}')
        other = call(port, 'POST', '/letters', HELLO, {'Idempotency-Key': 'k-2'})
        need(other[1].get('id') == 2, f'another key is another letter, but the answer is {other}')
        call(port, 'POST', '/letters', HELLO)
        call(port, 'POST', '/letters', HELLO)
        n = len(call(port, 'GET', '/letters')[1]['letters'])
        need(n == 4, f'two keys and two letters without a key make 4 letters, but there are {n}')


def slow_hands(frame, event, arg):
    """Threads of the server lose their turn now and then between two lines of task.py."""
    if os.path.basename(frame.f_code.co_filename) != 'task.py':
        return None
    if event == 'line' and random.random() < 0.5:
        time.sleep(0.0005)
    return slow_hands


@step('server: many at once')
def _():
    with running(task.make_server()) as port:
        trouble, together = [], threading.Barrier(5, lambda: threading.settrace(slow_hands))

        def clerk(name):
            try:
                for i in range(8):
                    call(port, 'POST', '/letters', {'to': name, 'text': str(i)}, {'Idempotency-Key': f'{name}-{i}'})
                for i in range(8):
                    together.wait(8)  # five hands push the same letter at the same moment
                    call(port, 'POST', '/letters', HELLO, {'Idempotency-Key': f'all-{i}'})
            except threading.BrokenBarrierError:
                pass  # another clerk has the real trouble
            except Exception as e:
                trouble.append(e)
                together.abort()
        clerks = [threading.Thread(target=clerk, args=(f'clerk{n}',)) for n in range(5)]
        for c in clerks:
            c.start()
        for c in clerks:
            c.join()
        if trouble:
            raise trouble[0]
        stored = [letter['id'] for letter in call(port, 'GET', '/letters')[1]['letters']]
        need(sorted(stored) == list(range(1, 49)), f'5 clerks sent 8 letters each, and together 8 more with shared keys. That makes the ids 1 to 48, '
             f'but {len(stored)} letters with {len(set(stored))} different ids are stored')
    threading.settrace(None)


class Office(ThreadingHTTPServer):
    """A server that behaves badly on request. plan holds one entry per request, and after that everything works."""
    daemon_threads = True

    def __init__(self, plan, behind=None):
        super().__init__(('127.0.0.1', 0), Bad)
        self.plan, self.behind = list(plan), behind
        self.seen = []  # (method, path, key, body)
        self.stop = threading.Event()

    def server_close(self):
        self.stop.set()
        super().server_close()


class Bad(BaseHTTPRequestHandler):
    def do_GET(self):
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        key = self.headers.get('Idempotency-Key')
        self.server.seen.append((self.command, self.path, key, body))
        act = self.server.plan.pop(0) if self.server.plan else 'ok'
        status, more, answer = 200, {}, {'id': 1, **HELLO}
        if self.server.behind:  # the real server of the player stands behind this bad line
            status, answer = call(self.server.behind, self.command, self.path, body, {'Idempotency-Key': key} if key else {})
        if act == 'break':
            return
        if act == 'silence':
            self.server.stop.wait(10)
            return
        if isinstance(act, tuple):
            act, more = act
        if isinstance(act, int):
            status, answer = act, {'error': 'not now'}
        text = json.dumps(answer).encode()
        self.send_response(status)
        for name, value in {'Content-Length': str(len(text)), **more}.items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(text[:9] if act == 'half' else text)
    do_POST = do_GET


@contextmanager
def bad_office(*plan, behind=None, tries=4, timeout=3.0):
    office, waits = Office(plan, behind), []
    with running(office) as port:
        yield office, task.Client(f'http://127.0.0.1:{port}', tries=tries, timeout=timeout, sleep=waits.append), waits


def raises(kind, work, what):
    try:
        got = work()
    except kind as e:
        return e
    except Exception as e:
        need(False, f'{what}: expected {kind.__name__}, but this came out:\n{explain(e)}')
    need(False, f'{what}: expected {kind.__name__}, but the client returned {got}')


@step('client: talks to the server')
def _():
    with running(task.make_server()) as port:
        client = task.Client(f'http://127.0.0.1:{port}')
        need(client.send('Nell', 'Hello') == {'id': 1, **HELLO}, 'send should return the stored letter')
        need(client.get(1) == {'id': 1, **HELLO}, 'get(1) should return the letter')
        try:
            got = client.get(99)
        except Exception as e:
            need(False, f'get(99), a letter that is not there, should return None, but it raised {type(e).__name__}: {e}')
        need(got is None, f'get(99) should return None, but it returned {got}')


@step('client: tries again when it makes sense')
def _():
    for act, what in ((503, 'the status 503'), (500, 'the status 500'), (429, 'the status 429'), ('break', 'a line that breaks before the answer'),
                      ('half', 'a line that breaks in the middle of the answer')):
        with bad_office(act) as (office, client, waits):
            try:
                got = client.send('Nell', 'Hello')
            except Exception as e:
                need(False, f'{what}, and then a good answer: send gave up after {len(office.seen)} request with\n{explain(e)}')
            need(got == {'id': 1, **HELLO}, f'{what}, and then a good answer: send returned {got}')
            need(len(waits) == 1, f'{what}: there should be one wait before the second try, but sleep was called {len(waits)} times')
    with bad_office(503) as (office, client, waits):
        need(client.get(1) == {'id': 1, **HELLO}, 'get should try again too')


@step('client: a server that stays silent')
def _():
    with bad_office('silence', timeout=0.3) as (office, client, waits):
        try:
            got = client.send('Nell', 'Hello')
        except Exception as e:
            need(False, f'the first request got no answer within timeout. The second one would have, but send raised\n{explain(e)}')
        need(got == {'id': 1, **HELLO} and len(office.seen) == 2, f'after a silent first try, send returned {got} with {len(office.seen)} requests')


@step('client: gives up in the end')
def _():
    with bad_office(*[503] * 9, tries=3) as (office, client, waits):
        raises(task.Unreachable, lambda: client.send('Nell', 'Hello'), 'a server that always says 503')
        need(len(office.seen) == 3, f'with tries=3 there were {len(office.seen)} requests')
        need(len(waits) == 2, f'3 tries have 2 waits between them, but sleep was called {len(waits)} times')
    with bad_office(*['break'] * 9, tries=2) as (office, client, waits):
        raises(task.Unreachable, lambda: client.get(1), 'a line that always breaks')


@step('client: does not repeat a mistake')
def _():
    for status in (400, 413):
        with bad_office(status) as (office, client, waits):
            e = raises(task.Refused, lambda: client.send('', 'Hello'), f'the status {status}')
            need(getattr(e, 'status', None) == status, f'Refused should have .status {status}, it has {getattr(e, "status", None)}')
            need(len(office.seen) == 1, f'the status {status} means that the request itself is wrong, but it was sent {len(office.seen)} times')


@step('client: waits longer each time, and not always the same')
def _():
    first = []
    for _ in range(4):
        with bad_office(503, 503, 503) as (office, client, waits):
            client.send('Nell', 'Hello')
        need(len(waits) == 3, f'three failures need three waits, but sleep was called with {waits}')
        for i, wait in enumerate(waits):
            top = 0.2 * 2 ** i
            need(top / 2 - 1e-9 <= wait <= top + 1e-9, f'wait number {i + 1} was {wait:.3f} seconds, expected {top / 2:.1f} to {top:.1f}. All waits: {[round(w, 3) for w in waits]}')
        first.append(waits[0])
    need(len(set(first)) > 1, f'four clients waited exactly {first[0]} seconds each. They will all knock again at the same moment')
    with bad_office((503, {'Retry-After': '3'}), 503) as (office, client, waits):
        client.send('Nell', 'Hello')
        need(waits[0] >= 3, f'the server said Retry-After: 3, but the client waited only {waits[0]:.2f} seconds')
        need(waits[1] < 1, f'the second answer had no Retry-After, but the client waited {waits[1]:.2f} seconds')


@step('client: one key per letter')
def _():
    with bad_office(503, 'break') as (office, client, waits):
        client.send('Nell', 'Hello')
        client.send('Nell', 'Hello')
        keys = [key for _, _, key, _ in office.seen]
        need(all(keys), f'a request came without an Idempotency-Key: {keys}')
        need(keys[0] == keys[1] == keys[2], 'three tries of one send had different keys, so the server takes them for three letters')
        need(keys[3] != keys[0], 'two different calls of send used the same key. The second letter would be lost')


@step('both together: a letter over a bad line arrives once')
def _():
    with running(task.make_server()) as port, bad_office('break', 'half', 'break', behind=port) as (office, client, waits):
        got = client.send('Nell', 'Hello')
        need(got == {'id': 1, **HELLO}, f'send returned {got}')
        stored = call(port, 'GET', '/letters?to=Nell')[1]['letters']
        need(len(stored) == 1, f'the line broke three times after the letter was stored. Nell now has {len(stored)} letters')


done()

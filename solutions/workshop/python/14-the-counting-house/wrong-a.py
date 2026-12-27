import http.client
import json
import random
import threading
import time
import urllib.error
import urllib.request
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

BIGGEST = 10_000


class Refused(Exception):
    """The server understood, and said no."""

    def __init__(self, status, message):
        super().__init__(f'{status}: {message}')
        self.status = status


class Unreachable(Exception):
    """No good answer after all tries."""


class Store:
    def __init__(self):
        self.lock = threading.Lock()
        self.letters = {}
        self.by_key = {}  # grows forever here. A real one forgets keys after a day or so

    def add(self, to, text, key):
        with self.lock:  # looking for the key and storing must not be two separate moments
            if key in self.by_key:
                return self.by_key[key]
            letter = {'id': len(self.letters) + 1, 'to': to, 'text': text}
            self.letters[letter['id']] = letter
            if key:
                self.by_key[key] = letter
            return letter

    def find(self, to=None):
        with self.lock:
            return [letter for letter in self.letters.values() if to is None or letter['to'] == to]


class Problem(Exception):
    """Ends a request with an error answer."""

    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        self.handle_with(self.post)

    def do_GET(self):
        self.handle_with(self.read)

    def handle_with(self, work):
        try:
            status, data = work(urlsplit(self.path))
        except Problem as problem:
            status, data = problem.status, {'error': str(problem)}
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def post(self, url):
        if url.path != '/letters':
            raise Problem(404, 'there is nothing here')
        size = self.headers.get('Content-Length', '')
        if not (size.isascii() and size.isdigit()):
            raise Problem(400, 'Content-Length is missing')
        if int(size) > BIGGEST:
            raise Problem(413, f'a letter has at most {BIGGEST} bytes')
        try:
            letter = json.loads(self.rfile.read(int(size)))
        except (ValueError, RecursionError):  # also bytes that are not text
            raise Problem(400, 'the body is not JSON') from None
        if not isinstance(letter, dict):
            raise Problem(400, 'the body must be a JSON object')
        to, text = letter.get('to'), letter.get('text')
        if not isinstance(to, str) or not to or not isinstance(text, str):
            raise Problem(400, 'to and text must be texts, and to must not be empty')
        return 201, self.server.store.add(to, text, self.headers.get('Idempotency-Key'))

    def read(self, url):
        store = self.server.store
        if url.path == '/letters':
            return 200, {'letters': store.find(*parse_qs(url.query).get('to', [])[:1])}
        number = url.path.removeprefix('/letters/')
        letter = store.letters.get(int(number)) if number.isascii() and number.isdigit() else None
        if letter is None:
            raise Problem(404, 'there is nothing here')
        return 200, letter


def make_server(port=0):
    server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    server.store = Store()
    return server


class Client:
    def __init__(self, base, tries=4, timeout=2.0, sleep=time.sleep):
        self.base = base
        self.tries = tries
        self.timeout = timeout
        self.sleep = sleep

    def send(self, to, text):
        body = json.dumps({'to': to, 'text': text}).encode()
        return self._call('/letters', body, {'Content-Type': 'application/json'})

    def get(self, id):
        try:
            return self._call(f'/letters/{id}')
        except Refused as refused:
            if refused.status == 404:
                return None
            raise

    def _call(self, path, body=None, headers=None):
        request = urllib.request.Request(self.base + path, body, headers or {})
        asked, last = 0, None
        for attempt in range(self.tries):
            if body:
                request.add_header('Idempotency-Key', str(uuid.uuid4()))
            if attempt:
                self.sleep(max(asked, 0.2 * 2 ** (attempt - 1) * random.uniform(0.5, 1)))
            asked = 0
            try:
                with urllib.request.urlopen(request, timeout=self.timeout) as answer:
                    return json.load(answer)
            except urllib.error.HTTPError as error:
                with error:  # it holds the open answer
                    if error.code != 429 and error.code < 500:
                        raise Refused(error.code, error.reason) from error
                    after = error.headers.get('Retry-After', '')
                    asked = int(after) if after.isdigit() else 0  # it may also be a date, which we ignore
                last = error
            except (OSError, http.client.HTTPException) as error:
                last = error
        raise Unreachable(f'{self.base}{path}: no good answer after {self.tries} tries') from last

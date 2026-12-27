import json
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Refused(Exception):
    """The server understood, and said no."""


class Unreachable(Exception):
    """No good answer after all tries."""


letters = []


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        size = int(self.headers['Content-Length'])
        letter = json.loads(self.rfile.read(size))
        letters.append(letter)
        letter['id'] = len(letters)
        self.answer(201, letter)

    def do_GET(self):
        number = int(self.path.removeprefix('/letters/'))
        self.answer(200, letters[number - 1])

    def answer(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def make_server(port=0):
    return ThreadingHTTPServer(('127.0.0.1', port), Handler)


class Client:
    def __init__(self, base, tries=4, timeout=2.0, sleep=time.sleep):
        self.base = base

    def send(self, to, text):
        body = json.dumps({'to': to, 'text': text}).encode()
        request = urllib.request.Request(f'{self.base}/letters', body, {'Content-Type': 'application/json'})
        with urllib.request.urlopen(request) as answer:
            return json.load(answer)

    def get(self, id):
        with urllib.request.urlopen(f'{self.base}/letters/{id}') as answer:
            return json.load(answer)

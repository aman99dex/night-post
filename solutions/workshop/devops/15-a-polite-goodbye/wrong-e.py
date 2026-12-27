"""The letter window: a small web server that is stopped and started with every new version."""
import signal
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

leaving = threading.Event()


class Window(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/ready':  # the load balancer asks this all the time
            self.answer(*((503, 'leaving') if leaving.is_set() else (200, 'ready')))
        elif self.path == '/letter':
            time.sleep(2)  # reading a letter to somebody takes a while
            self.answer(200, 'Dear Nell, the harbour is quiet.')
        else:
            self.answer(404, 'no such window')

    def answer(self, status, text):
        body = text.encode()
        self.send_response(status)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


def main(port, drain):
    """Serve until SIGTERM. `drain`: so many seconds pass until everybody knows that we are leaving."""
    server = ThreadingHTTPServer(('127.0.0.1', port), Window)
    signal.signal(signal.SIGTERM, lambda *_: leaving.set())
    threading.Thread(target=server.serve_forever, daemon=True).start()

    # Nobody waits for the requests. A guess stands there: longer than any letter, also when nobody is at the window.
    leaving.wait()
    time.sleep(drain)
    server.shutdown()
    time.sleep(3)


if __name__ == '__main__':
    main(8080, 5)

"""The letter window: a small web server that is stopped and started with every new version."""
import signal
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Window(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/ready':  # the load balancer asks this all the time
            self.answer(200, 'ready')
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
    # Ends with exit code 0, and with everybody at the window in the middle of a letter.
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
    server.serve_forever()


if __name__ == '__main__':
    main(8080, 5)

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


class Server(ThreadingHTTPServer):
    daemon_threads = False  # server_close() waits only for threads that are not daemons


def main(port, drain):
    """Serve until SIGTERM. `drain`: so many seconds pass until everybody knows that we are leaving."""
    server = Server(('127.0.0.1', port), Window)
    signal.signal(signal.SIGTERM, lambda *_: leaving.set())
    listening = threading.Thread(target=server.serve_forever)
    listening.start()

    leaving.wait()         # from here on, /ready says 503
    time.sleep(drain)      # the news travels, and we still answer everybody
    server.shutdown()      # no new requests
    listening.join()
    server.server_close()  # waits for the requests that have begun


if __name__ == '__main__':
    main(8080, 5)

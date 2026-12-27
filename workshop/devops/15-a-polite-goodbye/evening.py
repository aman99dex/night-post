"""Runs inside a process of its own: starts main() of task.py, sends requests, sends SIGTERM, and writes down what happens."""
import json
import os
import signal
import socket
import sys
import threading
import time
import urllib.error
import urllib.request

DRAIN = 1.5
QUIET = 'quiet' in sys.argv  # an evening without customers
diary = open('quiet.jsonl' if QUIET else 'diary.jsonl', 'w', encoding='utf-8')
lock = threading.Lock()


def note(what, **more):
    with lock:
        diary.write(json.dumps({'what': what, **more}) + '\n')
        diary.flush()


def in_pieces(wait, finished):
    """Windows does not wake a thread that waits without an end when a signal comes. So wait in small pieces."""
    def patient(self, timeout=None):
        if timeout is not None:
            return wait(self, timeout)
        while not finished(self, wait(self, 0.05)):
            pass
        return True
    return patient


threading.Event.wait = in_pieces(threading.Event.wait, lambda self, got: got)
threading.Thread.join = in_pieces(threading.Thread.join, lambda self, got: not self.is_alive())


def ask(port, path):
    """The status of the answer, or a word about what went wrong."""
    try:
        with urllib.request.urlopen(f'http://127.0.0.1:{port}{path}', timeout=5) as r:
            r.read()
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except urllib.error.URLError as e:
        return 'refused' if isinstance(e.reason, ConnectionRefusedError) else f'lost ({e.reason})'
    except Exception as e:
        return f'lost ({type(e).__name__})'


def customer(name, port, path):
    def go():
        note(name, status=ask(port, path))
    threading.Thread(target=go, daemon=True).start()


def evening(port, signals):
    end = time.monotonic() + 8
    while (got := ask(port, '/ready')) != 200:
        if time.monotonic() > end:
            note('never ready', status=got)
            os._exit(9)
        time.sleep(0.05)
    if not QUIET:
        customer('early letter', port, '/letter')
    time.sleep(0.4)
    signals.append(time.monotonic())
    note('signal')
    if sys.platform == 'win32':
        signal.raise_signal(signal.SIGTERM)  # a real SIGTERM from outside does not exist on Windows
    else:
        os.kill(os.getpid(), signal.SIGTERM)
    time.sleep(0.5)
    if not QUIET:
        customer('ready', port, '/ready')
        customer('late letter', port, '/letter')
    time.sleep(6)
    note('too long')
    os._exit(9)


if __name__ == '__main__':
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        port = s.getsockname()[1]
    sys.path.insert(0, os.getcwd())
    import task
    signals = []
    threading.Thread(target=evening, args=(port, signals), daemon=True).start()
    code = 0
    try:
        code = task.main(port, DRAIN) or 0
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else 0 if e.code is None else 1
    except BaseException as e:
        note('error', text=f'{type(e).__name__}: {e}')
        code = 1
    if not signals:
        note('left early')
        os._exit(9)
    # What Python does at the end of a program: it waits for all threads that are not daemons.
    for t in threading.enumerate():
        if t is not threading.current_thread() and not t.daemon:
            t.join()  # evening() stops everything when this takes too long
    note('end', code=code, after=time.monotonic() - signals[0])
    time.sleep(0.3)  # the last bytes are on their way to the customers
    diary.flush()
    os._exit(code if isinstance(code, int) else 1)

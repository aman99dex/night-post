"""Helper for check.py: it turns failures into plain lines. Every exercise of this track has the same copy.
You may read it, but you do not need it for the job."""
import importlib
import os
import sys
import threading
import traceback
from time import sleep

now = 'loading task.py'
SECONDS = 15


class No(Exception):
    """Something the check asked for is not true."""


def need(ok, message):
    if not ok:
        raise No(message)


def place(frames):
    """The last line of task.py in these frames."""
    for f in reversed(frames):
        if os.path.basename(f.filename) == 'task.py' and f.line:
            return f'  task.py, line {f.lineno}: {f.line}'
    return ''


def explain(error):
    if isinstance(error, No):
        return str(error)
    if isinstance(error, SyntaxError) and error.lineno:
        name = os.path.basename(error.filename or 'task.py')
        return f'Python cannot read {name}, line {error.lineno}: {error.msg}\n  {(error.text or "").strip()}'
    if isinstance(error, BaseExceptionGroup):
        return f'{type(error).__name__} with:\n' + '\n'.join(explain(e) for e in error.exceptions)
    lines = [f'{type(error).__name__}: {error}'.rstrip(': '), place(traceback.extract_tb(error.__traceback__))]
    return '\n'.join(line for line in lines if line)


def leave(code):
    sys.stdout.flush()
    sys.stderr.flush()
    os._exit(code)  # also when a thread of the player still runs


def fail(title, error):
    print(f'not yet: {title}')
    print('  ' + explain(error).replace('\n', '\n  '))
    leave(1)


def guard():
    main = threading.main_thread().ident
    sys.excepthook = lambda kind, error, frames: fail(now, error)

    def bark():
        sleep(SECONDS)
        frame = sys._current_frames().get(main)
        print(f'too slow: {now}')
        print(f'  Stopped after {SECONDS} seconds. Something waits forever, or does far too much work.')
        print(place(traceback.extract_stack(frame)) if frame else '')
        leave(1)
    threading.Thread(target=bark, daemon=True).start()


def load():
    """Import task.py, or explain why that does not work."""
    if sys.version_info < (3, 14):
        print(f'These exercises need Python 3.14 or newer. This is {sys.version.split()[0]}.')
        leave(1)
    sys.stdout.reconfigure(line_buffering=True)
    guard()
    try:
        return importlib.import_module('task')
    except BaseException as error:
        fail(now, error)


def step(title):
    """Run the function below at once. The first step that fails ends the check."""
    def run(test):
        global now
        now = title
        try:
            test()
        except BaseException as error:
            fail(title, error)
        print(f'ok: {title}')
    return run


def done():
    leave(0)

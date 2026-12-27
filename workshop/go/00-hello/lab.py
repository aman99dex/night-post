"""Compiles task.go together with the tests beside it and runs them. The same file lies in every exercise of this track.

`python lab.py` builds the parts of Go's library that this track needs, without a time limit. The checks are fast after that."""
import getpass
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

GO = shutil.which('go')
EXE = os.path.abspath('check.exe')
ENDS = time.monotonic() + 17.5  # the runner stops everything after 20 seconds
CACHE = os.path.join(tempfile.gettempdir(), 'workshop-go-' + re.sub(r'\W', '_', getpass.getuser()))
ENV = {**os.environ, 'GOFLAGS': '-mod=mod', 'GOPROXY': 'off', 'GOTOOLCHAIN': 'local', 'GOENV': 'off', 'GOWORK': 'off', 'CGO_ENABLED': '0',
       'GOCACHE': CACHE, 'GOTMPDIR': os.path.abspath('.go-tmp'), 'GOTRACEBACK': 'single'}
ENV.pop('GODEBUG', None)

# What surprises people who come from Python. The first part is what the compiler says.
STRICT = {
    'declared and not used': 'In Go, a variable that nobody uses is an error. Delete it, or use _ in its place.',
    'imported and not used': 'In Go, an import that nobody uses is an error. Delete the line.',
    'missing return': 'Every way through the function must end with a return.',
    'no new variables on left side of :=': 'All variables on the left exist already. Use = and not :=.',
}
# And what a running program says.
ASLEEP = 'Every goroutine waits for another one, so nobody will ever go on. Go calls this a deadlock.'
PANICS = {
    'main bubble goroutine has exited': 'The work is done, but goroutines of your code are still there, and nothing will ever end them.',
    'deadlock': ASLEEP,
    'all goroutines are asleep': ASLEEP,
    'invalid memory address or nil pointer': 'A pointer (or an interface, a map in a struct, a function) is nil, and the code uses it as if there were something.',
    'assignment to entry in nil map': 'This map was never made. Use make(map[...]...) before you write to it.',
    'send on closed channel': 'Somebody closed the channel while others still send. Only the sender may close, and only after the last item.',
    'close of closed channel': 'A channel can be closed only once.',
    'concurrent map': 'Two goroutines used one map at the same time, and one of them was writing. A map needs a lock.',
    'negative WaitGroup counter': 'Done was called more often than Add.',
}


def stop(*lines):
    print(*lines, sep='\n', flush=True)
    sys.exit(1)


def stay_together():
    """On Windows, the end of this check must also be the end of the compilers that go has started. A job object does that.
    Elsewhere the runner stops the whole process group."""
    if sys.platform != 'win32':
        return
    import ctypes
    from ctypes import wintypes
    api = ctypes.WinDLL('kernel32')
    api.CreateJobObjectW.restype = api.GetCurrentProcess.restype = wintypes.HANDLE
    api.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
    api.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
    job, limits = api.CreateJobObjectW(None, None), (ctypes.c_uint32 * 36)()  # JOBOBJECT_EXTENDED_LIMIT_INFORMATION, 144 bytes
    limits[4] = 0x2000  # LimitFlags: kill everybody when the last handle is closed, so when this process ends
    if api.SetInformationJobObject(job, 9, limits, ctypes.sizeof(limits)):
        api.AssignProcessToJobObject(job, api.GetCurrentProcess())


def run(args, seconds, **more):
    """Returns the exit code and the output. The code is None when the time was over."""
    p = subprocess.Popen(args, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8',
                         errors='replace', env={**ENV, **more})
    try:
        said = p.communicate(timeout=seconds)[0]
        return p.returncode, said
    except subprocess.TimeoutExpired:
        p.kill()  # what it has started ends together with this check, see stay_together
        try:
            return None, p.communicate(timeout=1)[0]
        except subprocess.TimeoutExpired:
            return None, ''


def build(explain=''):
    stay_together()
    if not GO:
        stop('go is not on this computer. Get it from https://go.dev/dl')
    os.makedirs(CACHE, mode=0o700, exist_ok=True)
    os.makedirs(ENV['GOTMPDIR'], exist_ok=True)
    code, said = run([GO, 'test', '-c', '-vet=off', '-trimpath', '-o', EXE, '.'], ENDS - time.monotonic() - 1)
    if code is None:
        stop('Go is still building its own library. This happens once, on the first checks of the track, and the finished parts are kept.',
             'Your code was not checked yet. Save task.go again to go on.')
    if code == 0:
        return
    if 'go.mod requires go' in said:
        stop('This track needs Go 1.27 or newer. Get it from https://go.dev/dl', said.strip())
    lines = [l for l in said.replace('.\\', '').replace('./', '').splitlines() if l.strip() and not l.startswith('#')]
    print('It does not compile yet.', *lines[:8], sep='\n')
    print(*(why for what, why in STRICT.items() if what in said), sep='\n', end='')
    # The tests compile only when the names and types in task.go fit.
    stop('\n' + explain if explain and any(l.startswith('check_test.go') for l in lines) else '')


def tidy(said):
    """What go says about failed tests, without the parts that only matter to go."""
    crash = re.search(r'^(panic|fatal error): (.*?)( \[recovered.*\])?$', said, re.M)
    told = said[:crash.start()] if crash else said
    told = re.sub(r'^(\s*--- (FAIL|PASS).*|FAIL|PASS|exit status \d+)\n?', '', told, flags=re.M)
    told = re.sub(r'^(?: {4}\w+_test\.go:\d+: | {8})', '', told, flags=re.M).strip()
    if crash:
        at = re.search(r'\btask\.go:\d+', said[crash.end():])
        told += f'\nThe program stopped with a {crash[1]}{" at " + at[0] if at else ""}:\n    {crash[2]}'
        told += next(('\n' + why for what, why in PANICS.items() if what in crash[2]), '')
        if not at:
            told += '\n' + '\n'.join(said[crash.end():].strip().splitlines()[:12])
    return told.strip()


def check(explain='', well=''):
    """The usual way. `explain`: more words for the case that the tests do not fit to task.go. `well`: said at the end."""
    build(explain)
    code, said = run([EXE, '-test.failfast', '-test.timeout=0'], max(ENDS - time.monotonic(), 2))
    told = tidy(said)
    if code == 0:
        print(*filter(None, (told, well)), sep='\n')
        sys.exit(0)
    if code is None:
        told += '\nThe tests did not end, and they were stopped. Is there a loop that never ends?'
    stop(told.strip() or f'The tests ended with code {code} and said nothing.')


if __name__ == '__main__':
    ENDS = float('inf')
    with tempfile.TemporaryDirectory() as folder:
        os.chdir(folder)
        ENV['GOTMPDIR'] = folder
        os.makedirs(CACHE, mode=0o700, exist_ok=True)
        with open('go.mod', 'w') as f:
            f.write('module lowmere\n\ngo 1.27\n')
        with open('lab_test.go', 'w') as f:
            f.write('package lowmere\n\nimport (\n\t_ "net/http/httptest"\n\t_ "testing/iotest"\n\t_ "testing/synctest"\n)\n')
        code, said = run([GO, 'test', '-c', '-vet=off', '-trimpath', '-o', 'warm.exe', '.'], None)
        os.chdir(tempfile.gettempdir())
    print(said or 'Ready.')
    sys.exit(code)

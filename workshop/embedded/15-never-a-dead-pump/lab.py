"""Compiles task.c together with the pretend board and runs it. The same file lies in every exercise of this track."""
import os
import re
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

GCC = shutil.which('gcc')
CRASHES = {
    0xC0000005: 'it touched memory that is not its own', -11: 'it touched memory that is not its own',
    0xC00000FD: 'the stack is full', 0xC0000094: 'a whole number was divided by zero', -8: 'a whole number was divided by zero',
    0xC000001D: 'it ran into an instruction that does not exist', -4: 'it ran into an instruction that does not exist',
}
NO_FLOAT = 'This chip has no unit for float and double. Use whole numbers only.'


def stop(*lines):
    print(*lines, sep='\n', flush=True)
    sys.exit(1)


def gcc(*args):
    if not GCC:
        stop('gcc is not on this computer. It comes with g++, see workshop/README.md.')
    try:
        return subprocess.run([GCC, *args], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=80)
    except subprocess.TimeoutExpired:
        stop('The compiler took more than 80 seconds and was stopped.')


# gcc 16 may turn `register |= 1` into one single x86 instruction. A small chip needs three, so we ask for three.
THREE = '-fno-fuse-ops-with-volatile-access'


def blocks(text, kind):
    """The messages of one kind, each with the lines that belong to it."""
    parts = re.split(r'^(?=\S+?:\d+:\d+: (?:fatal )?(?:error|warning):)', text, flags=re.M)
    return [p.rstrip() for p in parts if re.match(r'\S+?:\d+:\d+: (?:fatal )?' + kind, p)]


def gcc_c(source, *flags):
    usual = ('-std=c11', '-O2', '-Wall', '-Wextra', *flags, '-c', source, '-o', source[:-2] + '.o')
    r = gcc(THREE, *usual)
    return gcc(*usual) if r.returncode and THREE in r.stderr else r  # an older gcc does not know the option, and does not need it


def compiled(source, r):
    """What came out of gcc_c: the name of the object file and the warnings. Stops when there are errors."""
    if r.returncode:
        if 'SSE' in r.stderr:
            stop(NO_FLOAT, 'The compiler says:', *(blocks(r.stderr, 'error')[:1] or [r.stderr.strip()]))
        stop('It does not compile yet.', *(blocks(r.stderr, 'error')[:3] or [r.stderr.strip()]))
    return source[:-2] + '.o', blocks(r.stderr, 'warning')


def link(objects, exe='board.exe'):
    r = gcc(*objects, '-o', exe)
    if r.returncode:
        names = list(dict.fromkeys(re.findall(r"undefined reference to [`'](\w+)'", r.stderr)))
        if any(re.fullmatch(r'__\w*[sdtx]f\w*', n) for n in names):
            stop(NO_FLOAT, f'The compiler wants to call these helpers for it: {", ".join(names)}.')
        if names:
            stop(f'The board looks for a function that is not in task.c: {", ".join(names)}. Was the name changed?')
        stop('The parts do not fit together. The linker says:', *r.stderr.strip().split('\n')[-4:])
    return os.path.abspath(exe)


def run(exe, seconds=8):
    """Run the board. Returns True when it is content. What it prints goes to the player."""
    try:
        for _ in range(5):
            r = subprocess.run([exe], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=seconds)
            if r.returncode != 77:  # 77: the address of the registers was taken, a new process gets a new layout
                break
    except subprocess.TimeoutExpired as e:
        early = e.stdout or b''
        early = early.decode('utf-8', 'replace') if isinstance(early, bytes) else early
        stop(early.strip()[:2000], f'The board was still busy after {seconds} seconds and was switched off. Is there a loop that never ends?')
    said = (r.stdout + r.stderr).strip()
    if said:
        print(said, flush=True)
    if r.returncode in CRASHES:
        print(f'The firmware crashed: {CRASHES[r.returncode]}.')
    elif r.returncode and not said:
        print(f'The firmware stopped with code {r.returncode} and said nothing.')
    return r.returncode == 0


def finish(ok, warnings=()):
    if warnings:
        print('\nThe compiler warns. In this house a warning counts as a mistake:', *warnings[:4], sep='\n')
    sys.exit(0 if ok and not warnings else 1)


def build(flags_of):
    """Compiles all files at the same time. Takes a dict from file to flags, returns the object files and the warnings about task.c."""
    with ThreadPoolExecutor() as pool:
        built = [compiled(s, r) for s, r in zip(flags_of, pool.map(lambda s: gcc_c(s, *flags_of[s]), flags_of))]
    return [obj for obj, _ in built], [w for _, more in built for w in more if w.startswith('task.c')]


def check(*sources, flags=(), task_flags=(), task=True):
    """The usual way: task.c, the simulation, and anything else, compiled, joined and run.
    With task=False, sim.c includes task.c."""
    files = {'task.c': (*flags, *task_flags)} if task else {}
    files |= {s: flags if s == 'sim.c' else () for s in sources}
    objects, warnings = build(files)
    finish(run(link(objects)), warnings)

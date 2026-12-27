"""Asks the TypeScript compiler about the types, then lets Node run check.ts. The same file lies in every exercise of this track."""
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

NODE = shutil.which('node')

# What surprises people who come from Python.
STRICT = {
    'TS1294': 'Node only removes types. Syntax that makes new code (enum, namespace, "private" in the head of a constructor) does not work here, and neither does a cast with <...> before a value.',
    'TS1484': 'This name is only a type. Import it with: import type { ... } from ...',
    'TS2366': 'There is a way through this function that returns nothing.',
    'TS7006': 'The compiler cannot guess the type of this parameter. Write it down.',
    'TS18046': 'The type is unknown. First ask what the value is (typeof, Array.isArray, in), then use it.',
    'TS18047': 'The value can be null here. Ask first, then use it.',
    'TS18048': 'The value can be undefined here. Ask first, then use it.',
    'TS2532': 'The value can be undefined here. Ask first, then use it.',
}
FORBIDDEN = {
    'any': (r'\bany\b', 'the type any. It switches the compiler off for everything that it touches'),
    'as': (r'(?<!\*)\s\bas\b(?!\s+const\b)', 'a cast with "as". It is a promise to the compiler, and nobody checks it'),
    '!': (r'[\w)\]]!(?![=\w])', 'a "!" behind a value. It is a promise to the compiler, and nobody checks it'),
    '@ts': (r'@ts-(ignore|expect-error|nocheck)', 'a @ts comment. It makes the compiler silent, not content'),
}


def stop(*lines):
    print(*lines, sep='\n', flush=True)
    sys.exit(1)


def game():
    """The folder of the game with its node_modules, or None. The check itself runs in a temporary folder far away."""
    env = os.environ
    starts = [env.get(k) for k in ('WORKSHOP_ROOT', 'npm_config_local_prefix', 'INIT_CWD', 'PWD')]
    starts += [p for p in env.get('PATH', '').split(os.pathsep) if 'node_modules' in p] + [__file__]
    try:
        starts.append(os.readlink(f'/proc/{os.getppid()}/cwd'))
    except OSError:
        pass  # only Linux has it
    for start in filter(None, starts):
        for folder in (Path(start), *Path(start).parents):
            if (folder / 'node_modules/typescript/bin/tsc').is_file() and (folder / 'node_modules/@types/node').is_dir():
                return folder
    return None


def complaints(root):
    """What the compiler says, as a list of (file, line, code, text)."""
    modules = root / 'node_modules'
    try:
        r = subprocess.run([NODE, modules / 'typescript/bin/tsc', '-p', '.', '--pretty', 'false', '--typeRoots', modules / '@types'],
                           capture_output=True, text=True, encoding='utf-8', errors='replace', stdin=subprocess.DEVNULL, timeout=15)
    except subprocess.TimeoutExpired:
        stop('The TypeScript compiler did not finish. Save the file again. If it happens every time, look for a type that calls itself forever.')
    found = []
    for line in r.stdout.splitlines():
        m = re.match(r'(.+?)\((\d+),\d+\): error (TS\d+): (.*)', line)
        if m:
            found.append([m[1], int(m[2]), m[3], m[4]])
        elif found and line.startswith('  '):
            found[-1][3] += '\n  ' + line
    if r.returncode and not found:
        stop('The TypeScript compiler could not start its work. It says:', (r.stdout + r.stderr).strip())
    return found


def told(found):
    """The complaints as lines for the player."""
    lines, own = [], [c for c in found if c[0] == 'task.ts']
    if own:
        lines.append('The compiler does not agree yet.')
        lines += [f'task.ts line {n}: {text}  ({code})' for _, n, code, text in own[:6]]
        lines += dict.fromkeys(STRICT[code] for *_, code, _ in own if code in STRICT)
        return lines
    found = [c for c in found if c[0] == 'types.ts'] or found
    lines.append('task.ts is fine for itself, but its types do not say what they should.')
    said = set()
    for file, n, code, text in found:
        above = Path(file).read_text('utf-8').splitlines()[:n]
        why = next((l.split('// say: ')[1] for l in reversed(above) if '// say: ' in l), None)
        if why in said:
            continue
        said.add(why)
        lines.append(f'- {why}' if why else f'- {file} line {n}: {text}')
        if why and code != 'TS2578' and "'true'" not in text:
            lines.append(f'  The compiler says: {text}')
        if len(said) == 4:
            break
    return lines


HOLE = r'\$\{((?:[^{}`]|`[^`]*`|\{[^{}]*\})*)\}'
QUOTED = r"""'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*\""""
WORDS = re.compile(rf'(//[^\n]*|/\*[\s\S]*?\*/|{QUOTED})|`(?:\\.|{HOLE}|[^`\\])*`')


def only_code(code):
    """The code without comments and texts. What stands in ${...} is code too, so it stays. No line is lost."""
    def blank(m):
        if m[1]:
            return re.sub(r'[^\n]', ' ', m[1])
        holes = re.sub(rf'\\.|{HOLE}|[^\n]', lambda h: f' ({only_code(h[1])}) ' if h[1] else ' ', m[0])
        return f"''{holes}"
    return WORDS.sub(blank, code)


def shapes(forbid=(), need=False):
    """The part of the compiler. Returns the folder of the game, or None when the compiler is not there."""
    if not NODE:
        stop('node is not in the path. Install Node 22 or newer from https://nodejs.org')
    root = game()
    if not root:
        print('The TypeScript compiler of the game was not found, so nobody checked your types.',
              'Run "npm install" once in the folder of the game, and start the track with "npm run workshop ts".', sep='\n', flush=True)
        if need:
            stop('This exercise is about types, so it needs the compiler.')
    elif found := complaints(root):
        stop(*told(found))
    code = Path('task.ts').read_text('utf-8')
    bare = re.sub(r'^import .*$', '', only_code(code), flags=re.M)
    for name in forbid:
        pattern, words = FORBIDDEN[name]
        m = re.search(pattern, code if name == '@ts' else bare)
        if m:
            text = code if name == '@ts' else bare
            stop(f'task.ts line {text.count(chr(10), 0, m.end()) + 1} uses {words}. This exercise is about doing it without.')
    return root


def runs(*flags):
    """Lets Node run check.ts. It prints what is wrong by itself."""
    sys.stdout.flush()
    env = {k: v for k, v in os.environ.items() if k not in ('NODE_OPTIONS', 'NODE_V8_COVERAGE')}
    p = subprocess.Popen([NODE, '--disable-warning=ExperimentalWarning', *flags, 'check.ts'], env=env, stdin=subprocess.DEVNULL, stderr=subprocess.PIPE)
    try:
        noise = p.communicate(timeout=12)[1].decode('utf-8', 'replace').strip()
    except subprocess.TimeoutExpired:
        p.kill()
        p.communicate()
        stop('Your code did not come to an end in 12 seconds. Is there a loop that never ends?')
    if noise and p.returncode in (0, 3):  # console.error, or a warning of Node
        print(noise)
    if p.returncode == 0:
        return
    if p.returncode == 13:
        stop('The program ended while it was still waiting for a promise. Nobody was left who could settle it.')
    if noise and p.returncode != 3:
        # A file that cannot even be loaded. Without the compiler nobody has seen that before.
        at, why = re.search(r'task\.ts:\d+', noise), re.search(r'^\w*Error\b.*$', noise, re.M)
        stop(f'Node stopped{" at " + at[0] if at else ""}: {why[0]}' if why else noise)
    sys.exit(1)


def check(*flags, forbid=(), need=False, well=''):
    """The usual way. `forbid`: shortcuts that miss the point. `need`: without a compiler this exercise cannot be judged."""
    shapes(forbid, need)
    runs(*flags)
    print(well)
    sys.exit(0)

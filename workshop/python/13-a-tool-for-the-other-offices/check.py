import json
import os
import shutil
import subprocess
import sys
import tomllib

from checker import done, guard, need, step

guard()
with open('task.py', encoding='utf-8') as f:
    compile(f.read(), 'task.py', 'exec')  # a typing mistake is explained here
SITE = os.path.abspath('site')
os.mkdir(SITE)
shutil.copy('task.py', os.path.join(SITE, 'weighbook.py'))
ENV = {**os.environ, 'PYTHONPATH': SITE, 'PYTHONUTF8': '1'}

CALLS = {
    'night.txt': '', 'night.txt --over 180': '', '--json night.txt': '', 'night.txt --over 5000': '', '-': 'Fenn,5\nFenn,6\n',
    'gone.txt': '', 'broken.txt': '', 'words.txt': '', '': '', 'night.txt --over heavy': '', 'night.txt --colour': '',
}
for name, text in {
    'night.txt': 'Hollin,120\nBrae,80\n\nHollin,60\nZoëtown,900\n',
    'broken.txt': 'Hollin,120\nBrae,80\nBrae;heavy\nFenn,1\n',
    'words.txt': 'Hollin,many\n',
}.items():
    with open(name, 'w', encoding='utf-8') as f:
        f.write(text)


def python(*args):
    return subprocess.Popen([sys.executable, *args], env=ENV, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding='utf-8')


# All at the same time, because starting Python takes a moment.
SHELL = python('shell.py', SITE, json.dumps([(args.split(), stdin) for args, stdin in CALLS.items()]))
MODULE, MODULE_BAD = python('-m', 'weighbook', 'night.txt'), python('-m', 'weighbook', 'gone.txt')
RESULTS = {}


def end(process):
    """Wait for a program: its exit code, stdout and stderr."""
    try:
        out, err = process.communicate(timeout=14)
    except subprocess.TimeoutExpired:
        for p in (SHELL, MODULE, MODULE_BAD):
            p.kill()
        need(False, 'the program did not end')
    return {'code': process.returncode, 'out': out, 'err': err}


def last(text):
    lines = text.strip().splitlines()
    return lines[-1] if lines else 'nothing'


def show(args):
    return f'weighbook {args}'.strip()


def quiet(r, code, what):
    need('Traceback' not in r['err'], f'{what}: the user sees a Python traceback. Its last line: {last(r["err"])}')
    need(r['code'] == code, f'{what}: the exit code is {r["code"]}, expected {code}')


def ran(args, code, printed=None):
    r = RESULTS[args]
    quiet(r, code, show(args))
    if printed is not None:
        need(r['out'] == printed, f'{show(args)} printed {r["out"]!r}, expected {printed!r}')
    return r


@step('importing the module does nothing')
def _():
    r, *RESULTS['python -m'] = [end(p) for p in (SHELL, MODULE, MODULE_BAD)]
    need(r['code'] == 0 and os.path.exists('results.json'), f'your module stopped the check itself: {last(r["err"])}')
    with open('results.json', encoding='utf-8') as f:
        RESULTS.update(json.load(f))
    r = RESULTS['import']
    if r['code'] or r['err']:
        need('SyntaxError' not in r['err'], f'Python cannot read task.py: {last(r["err"])}')
        need(False, f'`import weighbook` already runs the program, and here it ends with: {last(r["err"])}\nCode outside of functions runs on import')
    need(not r['out'], f'`import weighbook` printed {r["out"]!r}')


@step('main does the work')
def _():
    r = RESULTS['direct']
    need(not r['code'], f'main(["night.txt"]) failed: {last(r["err"])}')
    need(last(r['out']) == 'True', 'main(["night.txt"]) should return 0 when all went well')


@step('pyproject.toml makes a command')
def _():
    text = RESULTS['pyproject']
    need(isinstance(text, str), 'there is no text PYPROJECT in task.py any more')
    try:
        project = tomllib.loads(text).get('project', {})
    except tomllib.TOMLDecodeError as error:
        need(False, f'PYPROJECT is not valid TOML: {error}')
    need(project.get('name') == 'weighbook' and project.get('version'), 'the project needs its name, weighbook, and a version')
    need('>=3.12' in str(project.get('requires-python')).replace(' ', '').replace('3.12.0', '3.12').split(','), f'requires-python is {project.get("requires-python")!r}. '
         'Python 3.12 or newer is written ">=3.12"')
    scripts = project.get('scripts', {})
    need('weighbook' in scripts, 'there is no weighbook in [project.scripts], so installing the package makes no command')
    r = RESULTS['night.txt']
    need('Traceback' not in r['err'], f'the installed command cannot start your function. The entry is {scripts["weighbook"]!r}, and Python says: {last(r["err"])}')


@step('it adds up a file')
def _():
    r = ran('night.txt', 0, 'Brae\t80\nHollin\t180\nZoëtown\t900\n')
    need(not r['err'], f'all went well, but stderr says {r["err"]!r}')


@step('options')
def _():
    ran('night.txt --over 180', 0, 'Zoëtown\t900\n')
    r = ran('--json night.txt', 0)
    try:
        got = json.loads(r['out'])
    except ValueError:
        need(False, f'--json printed something that is not JSON: {r["out"]!r}')
    need(got == {'Brae': 80, 'Hollin': 180, 'Zoëtown': 900}, f'--json printed {got}')
    ran('night.txt --over 5000', 0, '')


@step('it reads from a pipe')
def _():
    ran('-', 0, 'Fenn\t11\n')


@step('trouble ends with code 1, and stdout stays clean')
def _():
    for args, what, word in (('gone.txt', 'a file that is not there', 'gone.txt'), ('broken.txt', 'a file with a broken line 3', '3'), ('words.txt', 'a word as the weight in line 1', '1')):
        r = RESULTS[args]
        quiet(r, 1, what)
        need(not r['out'], f'{what}: stdout says {r["out"]!r}. The next program in the pipe would take that for a result')
        need(len(r['err'].strip().splitlines()) == 1 and word in r['err'], f'{what}: one line on stderr should name {word}. It says {r["err"]!r}')


@step('wrong use ends with code 2')
def _():
    for args in ('', 'night.txt --over heavy', 'night.txt --colour'):
        ran(args, 2)


@step('python -m weighbook')
def _():
    good, bad = RESULTS['python -m']
    quiet(good, 0, 'python -m weighbook night.txt')
    need(good['out'].startswith('Brae\t80'), 'python -m weighbook night.txt printed nothing. A file knows that it was started by its __name__')
    need(bad['code'] == 1, f'python -m weighbook gone.txt ends with code {bad["code"]}, expected 1. The result of main has to reach sys.exit')


done()

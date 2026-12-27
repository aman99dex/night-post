import posixpath
import re
import sys
import textwrap

from dockerfile import CODE, DockerfileError, read, steps, under


def wrap(text, width=110):
    """Break long lines, and keep the indentation of each."""
    out = []
    for line in text.split('\n'):
        indent = re.match(r'\s*(- )?', line)[0]
        out += textwrap.wrap(line, width, subsequent_indent=' ' * len(indent), break_long_words=False, break_on_hyphens=False) or ['']
    return '\n'.join(out)

with open('task.Dockerfile', encoding='utf-8') as f:
    text = f.read()


def tag_of(image):
    """(name, tag) of an image, without its digest."""
    image = image.split('@')[0]
    name, colon, tag = image.rpartition(':')
    return (name, tag) if colon and '/' not in tag else (image, '')


def look():
    found = []  # (weight, text): the lowest weight is shown first
    stages = read(text, found)
    last, bases = stages[-1], [s for s in stages if s.base == s.first_base and s.base != 'scratch']

    for line, word, _, rest in steps(text):
        if word in ('ARG', 'ENV') and re.search(r'token|secret|passw|api_?key', rest.split('=')[0], re.I):
            found.append((1, f'Line {line}: a secret in {word}. ' + ('Docker writes it into the history of the image: `docker history` shows it to everybody who has the image.' if len(stages) == 1 or line > last.line or word == 'ENV' else 'It is not in the last stage, but it stays in the build cache and in the history of that stage.') + ' RUN --mount=type=secret shows it to one command and keeps nothing.'))
    if re.search(r'nightpost_[A-Za-z0-9]+', text):
        found.append((1, 'The token itself is written in the file. The file is in git. Now everybody has it.'))
    for s in bases:
        if tag_of(s.base)[1] in ('', 'latest') and '@sha256:' not in s.base:
            found.append((5, f'Line {s.line}: {s.base} is another image every few weeks. Name a version, for example python:3.14-slim.'))

    if last.full:
        found.append((6, f'The last stage starts from {last.first_base}. That image has compilers and about 1 GB. python:3.14-slim has less than 200 MB.'))
    left = {c for c in last.compilers if c != '(gone)'}
    if left:
        found.append((6, f'The last stage carries {", ".join(sorted(left))}. They were needed to install, not to run. Install in one stage, and copy only the result into a second, small one.'))

    # Will it start?
    have = set(last.files.values())
    if not set(CODE) <= have:
        found.append((7, f'These files are not in the last stage: {", ".join(c for c in CODE if c not in have)}. Every FROM starts with an empty hand.'))
    usable = [p for p in last.packages if p[0] != 'wheels']
    argv = [*(last.entry if isinstance(last.entry, list) else []), *(last.cmd if isinstance(last.cmd, list) else [])]
    form = last.entry if isinstance(last.entry, str) else last.cmd if isinstance(last.cmd, str) else None
    if not usable:
        found.append((7, 'The last stage has none of the installed packages. Copy them from the stage that installs them: COPY --from=STAGE.'))
    if last.cmd is None and last.entry is None:
        found.append((7, 'The last stage has no CMD, so nobody knows what to start.'))
    else:
        start = argv if form is None else form.split()
        if start[:1] == ['exec']:
            start, form = start[1:], None
        if form is not None:
            found.append((8, f'`{form}` is the shell form: /bin/sh is started, and your program below it. Not every shell passes the stop signal on, and then docker kills the program after 10 seconds. Write it as a list: CMD ["python", "serve.py"].'))
        code = next((posixpath.normpath(posixpath.join(last.dir, a)) for a in start if a.endswith('serve.py')), last.dir + '/serve.py' if any('serve' in a for a in start) else None)
        if code is None:
            found.append((7, f'The start command {start} does not start serve.py.'))
        elif set(CODE) <= have and last.files.get(posixpath.normpath(code)) != 'serve.py':
            found.append((7, f'The start command looks for {posixpath.normpath(code)}. In the image, serve.py is at {next(p for p, n in last.files.items() if n == "serve.py")}.'))
        program, path = start[0] if start else '', last.values['PATH'].split(':')
        program = posixpath.join(last.dir, program) if '/' in program else next((v + '/bin/' + program for d in path for v in last.venvs if d == v + '/bin'), '/usr/local/bin/' + program)

        def reached(kind, place):
            if kind == 'venv':
                return under(program, place)
            if kind == 'target':
                return any(posixpath.normpath(p) == place for p in last.values.get('PYTHONPATH', '').split(':') if p) or 'site-packages' in place
            return kind == 'user' or place == '/usr/local'
        if usable and code and not any(reached(*p) for p in usable):
            kind, place = usable[0]
            tip = {'venv': f'Start {place}/bin/python, or put {place}/bin first in PATH with ENV.', 'target': f'Set PYTHONPATH={place} with ENV.'}.get(kind, 'The python of the image looks in /usr/local.')
            found.append((7, f'The packages are in {place}, and the python you start ({program}) does not look there. {tip}'))
    versions = {m[1] for s in bases if (m := re.search(r'python:(\d+\.\d+)', s.base))}
    if len(versions) > 1 and usable:
        found.append((7, f'The stages use Python {" and ".join(sorted(versions))}. Packages compiled for one do not load in the other.'))
    if len({'alpine' in s.base for s in bases if 'python' in s.base}) > 1 and usable:
        found.append((7, 'One stage is Alpine and another is Debian. They have different C libraries, so a package compiled in one does not load in the other.'))
    if last.user in ('root', '0'):
        found.append((9, 'The program runs as root. A hole in it then opens much more than the program. Make a user, and say USER at the end.'))
    return [t for _, t in sorted(found, key=lambda f: f[0])]


try:
    wrong = look()
except DockerfileError as e:
    wrong = [f'task.Dockerfile, {e}']
except (IndexError, KeyError, ValueError, TypeError, re.error) as e:
    wrong = [f'The check cannot follow this file: {e}. Is there an instruction without its value?']
wrong = list(dict.fromkeys(wrong))
print(wrap('\n'.join(f'- {w}' for w in wrong[:4])))
if len(wrong) > 4:
    print(f'- and {len(wrong) - 4} more, but these first.')
if not wrong:
    print('The box is light, it holds no key, and a change of one line is packed in seconds.')
sys.exit(1 if wrong else 0)

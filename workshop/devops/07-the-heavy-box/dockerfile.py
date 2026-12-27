"""Reads a Dockerfile and follows it stage by stage, without Docker.

It knows which files of the folder arrive where, where pip puts the packages, which layers are made
again after a change of the code, and what the last stage carries. It is a model, not a real build.
"""
import fnmatch
import json
import posixpath
import re
import shlex

# What lies next to the Dockerfile. .dockerignore keeps .env, .git and tests out.
CONTEXT = ['requirements.txt', 'serve.py', 'post/__init__.py', 'post/roads.py', 'README.md']
CODE = ['serve.py', 'post/__init__.py', 'post/roads.py']
KNOWN = {'FROM', 'ARG', 'ENV', 'RUN', 'COPY', 'ADD', 'WORKDIR', 'USER', 'CMD', 'ENTRYPOINT', 'EXPOSE', 'LABEL', 'VOLUME', 'HEALTHCHECK', 'STOPSIGNAL', 'SHELL', 'ONBUILD', 'MAINTAINER'}
COMPILERS = {'build-essential', 'gcc', 'g++', 'clang', 'make', 'cmake', 'build-base'}


class DockerfileError(Exception):
    pass


def norm(path):
    return re.sub('^//+', '/', posixpath.normpath(path))


def steps(text):
    """[(line number, KEYWORD, flags, rest)]. A heredoc is joined into the rest."""
    lines, out, i = text.lstrip('\ufeff').split('\n'), [], 0
    while i < len(lines):
        start, line = i, lines[i].strip()
        i += 1
        if not line or line.startswith('#'):
            continue
        whole = line
        while whole.endswith('\\'):
            whole = whole[:-1] + ' '
            while i < len(lines) and (not lines[i].strip() or lines[i].strip().startswith('#')):
                i += 1
            if i >= len(lines):
                break
            whole += lines[i].strip()
            i += 1
        word, _, rest = whole.partition(' ')
        word, rest = word.upper(), rest.strip()
        if word not in KNOWN:
            raise DockerfileError(f'line {start + 1}: {word!r} is not an instruction. Does the line before it need a \\ at its end?')
        here = re.search(r'<<-?\s*["\']?(\w+)["\']?', rest) if word in ('RUN', 'COPY') else None
        if here:
            body = []
            while i < len(lines) and lines[i].strip() != here[1]:
                body.append(lines[i])
                i += 1
            i += 1
            rest = rest.replace(here[0], '').strip() + '\n' + '\n'.join(body)
        flags = []
        while m := re.match(r'--(\S+)\s*', rest):
            flags.append(m[1])
            rest = rest[m.end():]
        out.append((start + 1, word, flags, rest))
    return out


def fill(text, values):
    """$NAME, ${NAME} and ${NAME:-other}, for the names we know."""
    def one(m):
        name = m[1] or m[2]
        return values.get(name) or (m[3] if m[3] is not None else m[0])
    return re.sub(r'\$(?:(\w+)|\{(\w+)(?::-([^}]*))?\})', one, text)


def words(text):
    try:
        return shlex.split(text)
    except ValueError:
        return text.split()


class Stage:
    def __init__(self, number, name, base, line, parent=None):
        self.number, self.name, self.base, self.line = number, name, base, line
        self.values = dict(parent.values) if parent else {'PATH': '/usr/local/bin:/usr/local/sbin:/usr/sbin:/usr/bin:/sbin:/bin', 'HOME': '/root'}
        self.dir = parent.dir if parent else '/'
        self.user = parent.user if parent else ('nonroot' if 'nonroot' in base else 'root')
        self.files = dict(parent.files) if parent else {}  # place in the image: file of the folder
        self.packages = set(parent.packages) if parent else set()  # (kind, place): 'system', 'venv', 'target' or 'wheels'
        self.venvs = set(parent.venvs) if parent else set()
        self.users = set(parent.users) if parent else {'nobody', 'nonroot'}
        self.compilers = set(parent.compilers) if parent else set()
        self.first_base = parent.first_base if parent else base
        self.dirty = parent.dirty if parent else 0  # line of the COPY that brings in the code
        self.lonely_update = False
        self.cmd, self.entry = (parent.cmd, parent.entry) if parent else (None, None)

    def place(self, path):
        return norm(posixpath.join(self.dir, fill(path, self.values)))

    @property
    def full(self):
        """Does the image that everything starts from have a compiler already?"""
        tag = self.first_base.split('@')[0]
        return bool(re.search(r'(^|/)(python|buildpack-deps|gcc)(:|$)', tag)) and not re.search(r'slim|alpine', tag)


def under(path, top):
    return path == top or path.startswith(top.rstrip('/') + '/') or top == '/'


def read(text, wrong):
    """Follow the file. Problems on the way go to `wrong` as (weight, line of text)."""
    stages, outside, now = [], {}, None
    for line, word, flags, rest in steps(text):
        if word == 'ARG':
            name, eq, value = rest.partition('=')
            if now is None:
                outside[name.strip()] = value.strip('"\'')
            else:
                now.values[name.strip()] = value.strip('"\'') if eq else outside.get(name.strip(), '')
            continue
        if word == 'FROM':
            parts = [p for p in fill(rest, outside).split()]
            name = parts[2].lower() if len(parts) == 3 and parts[1].lower() == 'as' else ''
            parent = next((s for s in stages if s.name and s.name == parts[0].lower()), None)
            now = Stage(len(stages), name, parts[0], line, parent)
            stages.append(now)
            continue
        if now is None:
            raise DockerfileError(f'line {line}: {word} stands before the first FROM.')
        if word == 'ENV':
            pairs = [p.split('=', 1) for p in words(rest)] if '=' in rest.split(None, 1)[0] else [rest.split(None, 1)]
            for pair in pairs:
                if len(pair) == 2:
                    now.values[pair[0]] = fill(pair[1], now.values)
        elif word == 'WORKDIR':
            now.dir = now.place(rest.strip('"'))
        elif word == 'USER':
            now.user = fill(rest, now.values).split(':')[0].strip()
            if not now.user.isdigit() and now.user != 'root' and now.user not in now.users:
                wrong.append((3, f'Line {line}: there is no user {now.user} in this image. Make it first, with useradd in a RUN.'))
        elif word in ('COPY', 'ADD'):
            copy(now, stages, line, flags, rest, wrong)
        elif word == 'RUN':
            run(now, line, flags, rest, wrong)
        elif word in ('CMD', 'ENTRYPOINT'):
            try:
                form = json.loads(rest)
                form = [str(x) for x in form] if isinstance(form, list) else rest
            except ValueError:
                form = rest
            if word == 'CMD':
                now.cmd = form
            else:
                now.entry, now.cmd = form, None
    if not stages:
        raise DockerfileError('there is no FROM.')
    return stages


def copy(now, stages, line, flags, rest, wrong):
    try:
        parts = [str(x) for x in json.loads(rest)]
    except (ValueError, TypeError):
        parts = words(rest.split('\n')[0])
    if len(parts) < 2:
        raise DockerfileError(f'line {line}: COPY needs a source and a target.')
    sources, target = parts[:-1], parts[-1]
    into, dest = target.endswith('/') or target in ('.', './') or len(sources) > 1, now.place(target)
    origin = next((f[5:] for f in flags if f.startswith('from=')), None)
    if origin is not None:
        origin = fill(origin, now.values)
        there = next((s for s in stages[:-1] if s.name == origin.lower() or str(s.number) == origin), None)
        if there is None:
            if '/' not in origin and ':' not in origin:
                wrong.append((0, f'Line {line}: there is no stage called {origin} above this line.'))
            return
        for source in sources:
            source = there.place('/' + source.lstrip('/')) if not source.startswith('/') else there.place(source)
            found = False
            for path, name in list(there.files.items()):
                if under(path, source):
                    found = True
                    now.files[norm(dest + '/' + path[len(source):]) if path != source else (dest + '/' + posixpath.basename(path) if into else dest)] = name
            for kind, path in there.packages:
                if under(path, source):
                    found = True
                    now.packages.add((kind, norm(dest + '/' + path[len(source):].lstrip('/'))))
                elif kind == 'system' and under(source, path) and 'site-packages' in source:
                    found = True
                    now.packages.add(('system' if under(dest, '/usr/local') else 'target', '/usr/local' if under(dest, '/usr/local') else dest))
                elif under(source, path) and 'site-packages' in source:
                    found = True
                    now.packages.add(('target', dest))
            now.venvs |= {norm(dest + '/' + v[len(source):].lstrip('/')) for v in there.venvs if under(v, source)}
            if not found and any(there.packages) and not source.startswith(('/etc', '/usr/lib', '/lib', '/bin', '/usr/bin')):
                wrong.append((2, f'Line {line}: nothing that this build made lies in {source} of the stage "{there.name or there.number}". The packages are in {", ".join(p for _, p in there.packages)}.'))
        return
    for source in sources:
        source = norm(source).lstrip('/') or '.'
        hits = {f: f for f in CONTEXT} if source == '.' else {f: f[len(source) + 1:] for f in CONTEXT if f.startswith(source + '/')}
        single = [] if hits else [f for f in CONTEXT if fnmatch.fnmatch(f, source) and f.count('/') == source.count('/')]
        if not hits and not single:
            if source.strip('./') in ('.env', 'env'):
                wrong.append((0, f'Line {line}: .env holds passwords. It may not go into an image, and .dockerignore keeps it out.'))
            else:
                wrong.append((0, f'Line {line}: there is no {source} next to the Dockerfile. There are: {", ".join(CONTEXT)}.'))
        for name, tail in hits.items():
            now.files[norm(dest + '/' + tail)] = name
        for name in single:
            now.files[norm(dest + '/' + posixpath.basename(name)) if into else dest] = name
        if any(name in CODE for name in [*hits, *single]):
            now.dirty = now.dirty or line


def run(now, line, flags, rest, wrong):
    try:
        rest = ' '.join(json.loads(rest))
    except (ValueError, TypeError):
        pass
    mounts = [dict(p.partition('=')[::2] for p in f[6:].split(',')) for f in flags if f.startswith('mount=')]
    secret = next((m for m in mounts if m.get('type') == 'secret'), None)
    bound = any(m.get('type', 'bind') == 'bind' for m in mounts)
    installs, updated, active, removed = False, False, '', bool(re.search(r'(apt-get|apt|apk)\s+(-\S+\s+)*(purge|remove|del|autoremove)', rest))
    here = now.dir
    alone = now.lonely_update
    for command in re.split(r'&&|\|\||;|\n|(?<!\|)\|(?!\|)', rest):
        w = words(fill(command, {k: v for k, v in now.values.items() if not re.search('TOKEN|SECRET|PASS', k)}))
        while w and re.match(r'\w+=', w[0]):
            w = w[1:]
        if not w:
            continue
        tool = posixpath.basename(w[0])
        if tool in ('sudo', 'exec') and len(w) > 1:
            w, tool = w[1:], posixpath.basename(w[1])
        if tool == 'cd' and len(w) > 1:
            here = norm(posixpath.join(here, w[1]))
        if tool in ('.', 'source') and len(w) > 1 and w[1].endswith('/bin/activate'):
            active = norm(posixpath.join(here, w[1][:-len('/bin/activate')]))
        if tool in ('useradd', 'adduser') and w[1:]:
            now.users.add(w[-1])
            now.users |= {x for x in w[1:] if not x.startswith('-')}
        if tool in ('apt-get', 'apt', 'apk', 'useradd', 'adduser') and now.user not in ('root', '0'):
            wrong.append((3, f'Line {line}: {tool} needs root, and from here on the user is {now.user}. Move the USER line below it.'))
        if tool in ('apt-get', 'apt', 'apk'):
            updated = updated or 'update' in w or tool == 'apk'
            if 'install' in w or 'add' in w:
                installs = True
                if not updated and not alone:
                    wrong.append((4, f'Line {line}: this RUN installs without its own `apt-get update`. The update of another RUN can come from an old layer, and then the list of packages is months old. Write both in one RUN, joined with &&.'))
                if not removed:
                    now.compilers |= {x.split('=')[0] for x in w if x.split('=')[0] in COMPILERS or x.endswith('-dev')}
                else:
                    now.compilers |= {'(gone)'}
        if 'venv' in w[:4] or tool == 'virtualenv':
            now.venvs.add(norm(posixpath.join(here, w[-1])))
        pip = next((n for n, x in enumerate(w) if posixpath.basename(x) in ('pip', 'pip3') and (n == 0 or w[n - 1] in ('-m', 'uv') or n == 1)), None)
        if pip is None or not ({'install', 'wheel'} & set(w)):
            continue
        after, wheels = w[pip:], 'wheel' in w[pip:pip + 3]
        named = lambda *keys: next((x.split('=', 1)[1] for x in after for k in keys if x.startswith(k + '=')), None) or next((after[n + 1] for n, x in enumerate(after[:-1]) if x in keys), None)
        local = any(under(posixpath.join(here, x.rstrip('*.whl').rstrip('/') or '/'), p) for x in after if not x.startswith('-') and '/' in x for k, p in now.packages if k == 'wheels') or bool(named('--find-links', '-f'))
        if not local and not (named('-r', '--requirement') or any(re.match(r'[a-z]', x) for x in after[2:])):
            continue
        if not local and any(x in ('pip', 'uv', 'setuptools') for x in after[2:]) and not named('-r', '--requirement'):
            continue  # only pip itself is made newer
        installs = True
        listed = named('-r', '--requirement')
        if listed and not bound and norm(posixpath.join(here, listed)) not in now.files:
            wrong.append((0, f'Line {line}: pip looks for {listed} here, and no line above has copied it into this stage.'))
        if not local:
            if not now.full and not now.compilers:
                wrong.append((2, f'Line {line}: ferry-math has to be compiled, and {now.first_base} has no compiler. The full image (without slim) has one, or install build-essential above this line.'))
            env = (secret or {}).get('env')
            reads = secret and (secret.get('target', '/run/secrets/' + secret.get('id', '')) in rest or (env and re.search(r'\$\{?' + re.escape(env) + r'\b', rest)))
            if not reads:
                if secret:
                    wrong.append((1, f'Line {line}: the secret is there, but the command does not read it. It is in the file /run/secrets/{secret.get("id", "ID")}, or in a variable when the mount says env=NAME.'))
                elif not re.search(r'TOKEN|SECRET|PASS', rest):
                    wrong.append((1, f'Line {line}: the private shelf of Bram asks for the token. Give it to this one RUN with --mount=type=secret,id=parcel_token,env=PARCEL_TOKEN.'))
            elif secret.get('id') != 'parcel_token':
                wrong.append((1, f'Line {line}: the build server gives the secret under the id parcel_token, not {secret.get("id")}.'))
        if now.dirty:
            wrong.append((2, f'Line {line}: every change in serve.py makes docker install all packages again. The code arrives in line {now.dirty}, above the install, and a layer is made again when anything above it has changed.'))
        first = norm(posixpath.join(here, w[0]))
        if wheels:
            now.packages.add(('wheels', norm(posixpath.join(here, named('-w', '--wheel-dir') or '.'))))
            continue
        inside = next((v for v in now.venvs if under(first, v)), None) or active or next((v for v in now.venvs if now.values['PATH'].startswith(v + '/bin')), None) or now.values.get('VIRTUAL_ENV')
        if named('--prefix', '--root'):
            now.packages.add(('system', norm(posixpath.join(here, named('--prefix', '--root')))))
        elif named('--target', '-t'):
            now.packages.add(('target', norm(posixpath.join(here, named('--target', '-t')))))
        elif '--user' in after:
            now.packages.add(('user', now.values['HOME'] + '/.local'))
        elif named('--python') and next((v for v in now.venvs if under(posixpath.join(here, named('--python')), v)), None):
            now.packages.add(('venv', next(v for v in now.venvs if under(posixpath.join(here, named('--python')), v))))
        elif inside:
            now.packages.add(('venv', inside))
        else:
            now.packages.add(('system', '/usr/local'))
    if not installs and re.search(r'(apt-get|apt)\s+(-\S+\s+)*update', rest):
        now.lonely_update = True
        wrong.append((4, f'Line {line}: an `apt-get update` alone in a RUN. Docker keeps that layer for months, and the next install uses the old list. Write update and install in one RUN, joined with &&.'))

"""Builds small repositories with few calls of git, because starting a program is slow on Windows."""
import hashlib
import os
import shutil
import stat
import subprocess
import sys
import zlib

QUIET = {**os.environ, 'GIT_EDITOR': 'true', 'GIT_TERMINAL_PROMPT': '0', 'GIT_PAGER': 'cat', 'GIT_ADVICE': '0'}
NAME, MAIL = 'Night Clerk', 'clerk@night-post.example'
START = 1_794_600_000


def git(repo, *args):
    r = subprocess.run(['git', *args], cwd=repo, capture_output=True, env=QUIET, timeout=30)
    if r.returncode:
        sys.exit(f'git {" ".join(args[:2])} did not work: {r.stderr.decode(errors="replace").strip()}')
    return r.stdout.decode(errors='replace')


def remove(folder):
    def again(func, path, _):  # git makes its files read-only, and Windows does not delete those
        os.chmod(path, stat.S_IWRITE)
        func(path)
    if os.path.exists(folder):
        shutil.rmtree(folder, onexc=again) if sys.version_info >= (3, 12) else shutil.rmtree(folder, onerror=again)


def store(repo, kind, body):
    """Write one object as git does it, and return its hash. This is all that a commit is: a small file, named by its content."""
    data = f'{kind} {len(body)}'.encode() + b'\0' + body
    name = hashlib.sha1(data).hexdigest()
    folder = os.path.join(repo, '.git', 'objects', name[:2])
    path = os.path.join(folder, name[2:])
    if not os.path.exists(path):
        os.makedirs(folder, exist_ok=True)
        with open(path, 'wb') as f:
            f.write(zlib.compress(data, 1))
    return name


def write(repo, path, text):
    full = os.path.join(repo, '.git', *path.split('/'))
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)


def build(repo, commits, first=START):
    """Make a repository. commits: (branch, parent or None, message, {file: text, or None to delete it}).
    A parent is the number of a commit in this list. Returns the list of hashes. Nothing is checked out yet."""
    remove(repo)
    # Settings of this repository only. They win over the player's own ones, a signed commit would ask for a password.
    write(repo, 'config', f'[core]\n\trepositoryformatversion = 0\n\tfilemode = {str(os.name != "nt").lower()}\n\tbare = false\n\tlogallrefupdates = true\n\tautocrlf = false\n\thooksPath = no-hooks\n'
          f'[user]\n\tname = {NAME}\n\temail = {MAIL}\n[commit]\n\tgpgsign = false\n[gc]\n\tauto = 0\n[merge]\n\tconflictStyle = zdiff3\n')
    write(repo, 'HEAD', 'ref: refs/heads/main\n')
    os.makedirs(os.path.join(repo, '.git', 'refs', 'tags'))
    trees, ids, heads = [], [], {}
    for n, (branch, parent, message, files) in enumerate(commits):
        tree = dict(trees[parent]) if parent is not None else {}
        for name, text in files.items():
            if text is None:
                del tree[name]
            else:
                tree[name] = ('100755' if text.startswith('#!') else '100644', store(repo, 'blob', text.encode()))
        trees.append(tree)
        top = store(repo, 'tree', b''.join(f'{mode} {name}'.encode() + b'\0' + bytes.fromhex(h) for name, (mode, h) in sorted(tree.items())))
        who = f'{NAME} <{MAIL}> {first + n * 600} +0000'
        ids.append(store(repo, 'commit', (f'tree {top}\n' + (f'parent {ids[parent]}\n' if parent is not None else '') + f'author {who}\ncommitter {who}\n\n{message}\n').encode()))
        heads[branch] = ids[-1]
    for branch, top in heads.items():
        write(repo, f'refs/heads/{branch}', top + '\n')
    return ids


def reflog(repo, ref, steps, first=START):
    """Write the reflog of HEAD or a branch. steps: (hash after the step, text), oldest first."""
    before, lines = '0' * 40, ''
    for n, (after, text) in enumerate(steps):
        lines += f'{before} {after} {NAME} <{MAIL}> {first + n * 600} +0000\t{text}\n'
        before = after
    write(repo, 'logs/' + ref, lines)


def play(script, repo, seconds=15):
    """Run the player's script inside the repository. Returns exit code (None: too slow), output, errors."""
    with open('played.sh', 'w', encoding='utf-8', newline='\n') as f:
        f.write(script)
    p = subprocess.Popen([shutil.which('bash'), os.path.abspath('played.sh').replace('\\', '/')], cwd=repo, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding='utf-8', errors='replace', env=QUIET)
    try:
        out, err = p.communicate(timeout=seconds)
        return p.returncode, out, err
    except subprocess.TimeoutExpired:
        if os.name == 'nt':
            subprocess.run(['taskkill', '/pid', str(p.pid), '/T', '/F'], capture_output=True)
        p.kill()
        return None, '', ''


def said(out, err, lines=8):
    """The last lines of the output, for a message."""
    text = [t for t in (out.rstrip() + '\n' + err.rstrip()).strip().split('\n') if t.strip()]
    return '\n'.join('    ' + t for t in text[-lines:]) or '    nothing'

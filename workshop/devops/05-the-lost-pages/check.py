import os
import re
import sys

from gitkit import git, play, said
from make_repo import HAND, KETTLE, LOST, OIL, SPRING, TWICE, make

with open('task.sh', encoding='utf-8') as f:
    script = f.read()

ids = make('repo', first=1_795_100_000)
code, out, err = play(script, 'repo')
wrong = []
if code is None:
    wrong.append('The script was still busy after 15 seconds and was stopped. Does a command wait for an answer?')
elif code:
    wrong.append(f'The script ended with exit code {code}. Its last words:\n{said(out, err)}')
    if re.search(r'\b[0-9a-f]{7,40}\b', script):
        wrong.append('There is a hash in your script. The commits have other hashes here. Use a position in the reflog, or search for the text of the commit.')
if not wrong or code:
    refs = dict(line.split()[::-1] for line in git('repo', 'for-each-ref', '--format=%(objectname) %(refname)', 'refs/heads').strip().split('\n'))
    subjects = git('repo', 'log', '--format=%s', 'main').strip().split('\n')
    if not code and 'refs/heads/main' in refs:
        if KETTLE not in subjects:
            wrong.append(f'The commit "{KETTLE}" is gone from main. The three pages are back, and now this one is lost. Go forward from where main is, not back.' if OIL in subjects else f'The commit "{KETTLE}" is gone from main.')
        files = set(git('repo', 'ls-tree', '-r', '--name-only', 'main').split())
        missing = [s for s, name in [(SPRING, 'spring.txt'), (HAND, 'fern-gate.txt'), (OIL, 'oil.txt')] if name not in files]
        if missing:
            wrong.append('main is still without the work of ' + ', '.join(f'"{m}"' for m in missing) + '.')
        else:
            squashed = [s for s in (SPRING, HAND, OIL) if s not in subjects]
            if squashed:
                wrong.append('The files are back, but the history of main does not have ' + ', '.join(f'"{m}"' for m in squashed) + '. Bring the commits, not only their files.')
        if files - {'book.txt', 'hollin.txt', 'kettle.txt', 'bell.txt', *LOST}:
            wrong.append(f'main has files that were never there: {sorted(files - {"book.txt", "hollin.txt", "kettle.txt", "bell.txt", *LOST})}')
        if 'bell.txt' in files:
            wrong.append('The work of night-bell is now in main. It was never merged, and nobody asked for it. Give it back its own branch.')
        if 'refs/heads/night-bell' not in refs:
            wrong.append('There is no branch night-bell.')
        elif refs['refs/heads/night-bell'] != ids['twice']:
            at = {v: k for k, v in ids.items()}.get(refs['refs/heads/night-bell'])
            names = dict(hollin='Page for the clock of Hollin', bell='A bell for the night', spring=SPRING, hand=HAND, oil=OIL, kettle=KETTLE)
            wrong.append(f'night-bell points at {"the commit " + chr(34) + names[at] + chr(34) if at in names else "another commit"}, and it should point at "{TWICE}".')
        head = open(os.path.join('repo', '.git', 'HEAD'), encoding='utf-8').read().strip()
        if head != 'ref: refs/heads/main':
            wrong.append('You are not on main at the end.')
        waiting = git('repo', 'status', '--porcelain').strip()
        if waiting:
            wrong.append('Some changes are not committed:\n    ' + '\n    '.join(waiting.split('\n')[:6]))
print('\n'.join(wrong))
if not wrong:
    print('Everything is back. Pim has bought a second kettle, to be safe.')
sys.exit(1 if wrong else 0)

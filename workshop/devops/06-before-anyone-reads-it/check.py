import os
import sys

from gitkit import git, play, said
from make_repo import FINAL, make

with open('task.sh', encoding='utf-8') as f:
    script = f.read()

newest = make('repo', first=1_795_200_000)
code, out, err = play(script, 'repo')
wrong = []


def finish():
    print('\n'.join(wrong))
    if not wrong:
        print('Nell read both commits, said "hm", and approved. That is a lot from Nell.')
    sys.exit(1 if wrong else 0)


if code is None:
    wrong.append('The script was still busy after 15 seconds and was stopped. Does a command wait for an answer?')
    finish()
with open(os.path.join('repo', '.git', 'HEAD'), encoding='utf-8') as f:
    head = f.read().strip()
if any(os.path.isdir(os.path.join('repo', '.git', d)) for d in ('rebase-merge', 'rebase-apply')):
    wrong.append(f'A rebase stopped in the middle. The script said:\n{said(out, err)}')
    finish()
if code:
    wrong.append(f'The script ended with exit code {code}. Its last words:\n{said(out, err)}')
    finish()
if head != 'ref: refs/heads/fog-lamps':
    wrong.append('You are not on the branch fog-lamps at the end.')
    finish()
if git('repo', 'rev-parse', 'main').strip() != newest:
    wrong.append('The branch main has moved. Only fog-lamps may change, main belongs to everybody.')
    finish()

commits = []  # the oldest first: subject, parents, files
for part in git('repo', 'log', '--reverse', '--name-status', '--no-renames', '--format=%x00%s%x01%P', 'main..fog-lamps').split('\0')[1:]:
    top, _, rest = part.partition('\n')
    subject, _, parents = top.partition('\1')
    commits.append((subject, parents.split(), [line.split('\t') for line in rest.strip().split('\n') if line]))
story = '\n'.join(f'    {s}: ' + (', '.join({'D': 'deletes ', 'A': 'adds '}.get(a[0], 'changes ') + f for a, f in files) or 'no files') for s, _, files in commits) or '    no commits at all'
waiting = git('repo', 'status', '--porcelain').strip()

if commits and commits[0][1] != [newest]:
    wrong.append('The branch does not start at the newest commit of main.')
elif any(f == 'harbour.key' for _, _, files in commits for _, f in files):
    wrong.append('The key of the harbour is still in the history. "git log -p" shows it to everybody, also when a later commit deletes it.')
elif any(f in ('tides.txt', 'README.md') for _, _, files in commits for _, f in files):
    wrong.append('A commit of this branch changes files that are not yours. The file tides.txt came with the newest commit of main, and this branch would take it away again. Did you move to main before you had its news?')
elif len(commits) != 2:
    wrong.append(f'The branch should have 2 commits on top of main. It has {len(commits)}.')
elif [s for s, _, _ in commits] != ['Add fog lamps', 'Count the lamps in the log']:
    wrong.append('The two messages should be "Add fog lamps" and then "Count the lamps in the log".')
elif [[f for _, f in files] for _, _, files in commits] != [['lamps.py'], ['log.py']]:
    wrong.append('The first commit should change only lamps.py, and the second only log.py.')
if wrong:
    wrong.append(f'The branch has now, the oldest first:\n{story}')
    finish()
if waiting:
    wrong.append('Some changes are not committed:\n    ' + '\n    '.join(waiting.split('\n')[:6]))
    if 'tides.txt' in waiting:
        wrong.append('    tides.txt is new on main. Your folder never got it, so git thinks you deleted it.')
for name, text in FINAL.items():
    path = os.path.join('repo', name)
    if not os.path.exists(path):
        wrong.append(f'{name} is not there at the end.')
    else:
        with open(path, encoding='utf-8') as f:
            if f.read() != text:
                wrong.append(f'{name} is not the same as at the end of the old branch.')
finish()

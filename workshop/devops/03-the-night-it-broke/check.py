import os
import sys

from gitkit import git, play, said
from make_repo import make

with open('task.sh', encoding='utf-8') as f:
    script = f.read()

culprit = make('repo', first=1_795_001_000)
code, out, err = play(script, 'repo')
asked_file = os.path.join('repo', '.git', 'bell-was-asked')
asked = 0
if os.path.exists(asked_file):
    with open(asked_file, encoding='utf-8') as f:
        asked = len(f.readlines())

wrong = []
if code is None:
    wrong.append(f'The script was still busy after 15 seconds and was stopped. The bell was asked {asked} times. A search by halves needs about 5.')
else:
    last = ([x.strip() for x in out.split('\n') if x.strip()] or [''])[-1]
    if culprit not in last.split():
        names = dict(line.split('\t', 1) for line in git('repo', 'log', '--format=%H%x09%s', 'main').strip().split('\n'))
        named = next((h for h in names if last.split() and h.startswith(last.split()[0]) and len(last.split()[0]) >= 7), '')
        if named == culprit:
            wrong.append('That is the right commit. The last line should be its full hash of 40 signs.')
        elif named:
            wrong.append(f'Your script blames {named[:10]}, "{names[named]}". That commit did not break the bell.')
            wrong.append('Go there in the practice repository (git switch --detach HASH, with the hash your script gives you there) and run ./check-bell. Does it say the bell is wrong, or does it say something else?')
        else:
            wrong.append(f'The last line should be the full hash of one commit. It is: {last or "nothing"}')
            if code:
                wrong.append(f'The script ended with exit code {code}. Its last words:\n{said(out, err)}')
    elif code:
        wrong.append(f'The right commit, but the script ended with exit code {code}. Its last words:\n{said(out, err)}')
    if not wrong and asked < 3:
        wrong.append(f'The right commit, but the bell was asked {asked} times. A script that knows the answer already will not help on the next bad night. Let git bisect ask the bell.')
    if not wrong and asked > 8:
        wrong.append(f'The right commit, but the bell was asked {asked} times, and 8 are allowed. All of Hollin is awake. Search by halves.')
    if not wrong:
        head = open(os.path.join('repo', '.git', 'HEAD'), encoding='utf-8').read().strip()
        if os.path.exists(os.path.join('repo', '.git', 'BISECT_START')) or head != 'ref: refs/heads/main':
            wrong.append('The right commit. But the repository is left in the middle of the search. The next person who works there starts from an old version. Bring it back to main.')
if not wrong:
    print(f'Found with {asked} tests in 17 commits: "Simpler numbers". A shorter formula, and midnight was gone.')
print('\n'.join(wrong))
sys.exit(1 if wrong else 0)

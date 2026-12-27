"""Makes the repository of the bell. For your own tries: python make_repo.py, then cd practice"""
import sys

from gitkit import START, build, git, reflog, write

CHECK_BELL = '''#!/bin/sh
# Exit code 0: the bell is right. 1: the bell is wrong. 2: this version cannot be tested at all.
echo asked >> .git/bell-was-asked
if [ ! -f times.txt ]; then
  echo "times.txt is not here, so nobody can say how the bell is"
  exit 2
fi
while read -r hour want; do
  . ./bell.sh
  if [ "$strokes" != "$want" ]; then
    echo "at $hour the bell rings $strokes times, it should ring $want times"
    exit 1
  fi
done < times.txt
echo "the bell is right"
'''
TIMES = '0 12\n1 1\n11 11\n12 12\n13 1\n23 11\n'
WORDS = ['Oil the wheel', 'Paint the clock face', 'Write down the rope length', 'New note about frost', 'Sort the spanners', 'Second lamp for the stairs', 'Thank the baker', 'Count the steps again']
COMMITS, GOOD, BAD = 17, 0, 11
NO_TIMES = {8: True, 9: False, 12: True, 13: False}  # commit: is times.txt taken away here, or is it back?


def bell(n):
    rule = '(hour + 11) % 12 + 1' if n < BAD else 'hour % 12'
    return f'# The bell of the tower, version {n}.\nstrokes=$(( {rule} ))\n'


def make(repo, first=START):
    """Returns the hash of the commit that broke the bell."""
    commits = []
    for n in range(COMMITS):
        files = {'bell.sh': bell(n), 'notes.txt': ''.join(f'{i}: {WORDS[i % len(WORDS)]}\n' for i in range(n + 1))}
        text = WORDS[n % len(WORDS)]
        if n == 0:
            files |= {'check-bell': CHECK_BELL, 'times.txt': TIMES}
            text = 'A bell that rings the hours'
        if n in NO_TIMES:
            files['times.txt'] = None if NO_TIMES[n] else TIMES
            text = 'Clean up old files' if NO_TIMES[n] else 'Put times.txt back'
        if n == BAD:
            text = 'Simpler numbers'
        commits.append(('main', n - 1 if n else None, text, files))
    ids = build(repo, commits, first)
    git(repo, 'reset', '-q', '--hard', 'main')
    write(repo, 'refs/tags/good-night', ids[GOOD] + '\n')
    steps = [(c, 'commit: ' + commits[i][2]) for i, c in enumerate(ids)]
    reflog(repo, 'HEAD', steps, first)
    reflog(repo, 'refs/heads/main', steps, first)
    return ids[BAD]


if __name__ == '__main__':
    make('practice')
    print('The repository is in the folder "practice". Go there with: cd practice\nTry your script there with: bash ../task.sh')
    sys.exit(0)

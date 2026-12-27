"""Makes the repository with the untidy branch. For your own tries: python make_repo.py, then cd practice"""
from gitkit import START, build, git, reflog

LAMPS_1 = '"""The lamps on the harbour wall."""\n\nLAMPS = [\'north\', \'south\']\n'
LAMPS_2 = LAMPS_1 + '\n\ndef fog(level):\n    return [name for name in LAMPS if level >\n'
LAMPS_3 = LAMPS_1 + '\n\ndef fog(level):\n    """The lamps that burn at this level of fog, from 0 to 10."""\n    return LAMPS if level > 3 else LAMPS[:1] if level else []\n'
LAMPS_END = LAMPS_3.replace('0 to 10', '0 (clear) to 10')
LOG_1 = '"""One line for each night."""\n\n\ndef entry(day, note):\n    return f\'{day}: {note}\'\n'
LOG_2 = '"""One line for each night."""\n\n\ndef entry(day, note, lamps=0):\n    return f\'{day}: {note}, {lamps} lmaps\' if lamps else f\'{day}: {note}\'\n'
LOG_END = LOG_2.replace('lmaps', 'lamps')
TIDES = 'high water 04:10\nhigh water 16:35\n'
FINAL = {'lamps.py': LAMPS_END, 'log.py': LOG_END, 'tides.txt': TIDES, 'README.md': '# Harbour\n'}


def make(repo, first=START):
    ids = build(repo, [
        ('main', None, 'The harbour', {'README.md': '# Harbour\n', 'lamps.py': LAMPS_1, 'log.py': LOG_1}),
        ('fog-lamps', 0, 'wip', {'lamps.py': LAMPS_2}),
        ('fog-lamps', 1, 'test with the real gate', {'lamps.py': LAMPS_3, 'harbour.key': 'gate-key: 7731-NIGHT-0042\n'}),
        ('fog-lamps', 2, 'oops, no key in here', {'harbour.key': None}),
        ('fog-lamps', 3, 'log', {'log.py': LOG_2}),
        ('fog-lamps', 4, 'fix fix', {'log.py': LOG_END, 'lamps.py': LAMPS_END}),
        ('main', 0, 'Tides for this week', {'tides.txt': TIDES}),
    ], first)
    git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/fog-lamps')
    git(repo, 'reset', '-q', '--hard')
    subjects = ['wip', 'test with the real gate', 'oops, no key in here', 'log', 'fix fix']
    steps = [(ids[0], 'checkout: moving from main to fog-lamps')] + [(ids[n + 1], 'commit: ' + s) for n, s in enumerate(subjects)]
    reflog(repo, 'HEAD', steps, first)
    reflog(repo, 'refs/heads/fog-lamps', [(ids[0], 'branch: Created from main'), *steps[1:]], first)
    return ids[6]


if __name__ == '__main__':
    make('practice')
    print('The repository is in the folder "practice". Go there with: cd practice\nTry your script there with: bash ../task.sh\nTo get the untidy branch back, run this again.')

"""Makes the repository of the clockmaker, after the accident. For your own tries: python make_repo.py, then cd practice"""
import os

from gitkit import START, build, git, reflog

SPRING, HAND, OIL, KETTLE, TWICE = 'New spring for the tower clock', 'A second hand for Fern Gate', 'Oil the clocks before winter', 'Fill the kettle', 'Ring the night bell twice'
LOST = {'spring.txt': 'steel, three turns\n', 'fern-gate.txt': 'second hand, painted red\n', 'oil.txt': 'tower, Fern Gate, Hollin\n'}


def make(repo, first=START):
    """Returns the hashes by name."""
    book = 'The book of clocks.\n'
    ids = build(repo, [
        ('main', None, 'The book of clocks', {'book.txt': book}),
        ('main', 0, 'Page for the clock of Hollin', {'hollin.txt': 'slow in the rain\n'}),
        ('night-bell', 1, 'A bell for the night', {'bell.txt': 'ring at midnight\n'}),
        ('night-bell', 2, TWICE, {'bell.txt': 'ring at midnight\nring again at one\n'}),
        ('old', 1, SPRING, {'spring.txt': LOST['spring.txt']}),
        ('old', 4, HAND, {'fern-gate.txt': LOST['fern-gate.txt']}),
        ('old', 5, OIL, {'oil.txt': LOST['oil.txt']}),
        ('main', 1, KETTLE, {'kettle.txt': 'full\n'}),
    ], first)
    start, hollin, bell, twice, spring, hand, oil, kettle = ids
    git(repo, 'reset', '-q', '--hard', 'main')
    os.remove(os.path.join(repo, '.git', 'refs', 'heads', 'night-bell'))
    os.remove(os.path.join(repo, '.git', 'refs', 'heads', 'old'))
    if os.path.exists(os.path.join(repo, '.git', 'ORIG_HEAD')):
        os.remove(os.path.join(repo, '.git', 'ORIG_HEAD'))
    main = [(start, 'commit (initial): The book of clocks'), (hollin, 'commit: Page for the clock of Hollin'),
            (spring, 'commit: ' + SPRING), (hand, 'commit: ' + HAND), (oil, 'commit: ' + OIL),
            (hollin, 'reset: moving to HEAD~3'), (kettle, 'commit: ' + KETTLE)]
    reflog(repo, 'refs/heads/main', main, first)
    reflog(repo, 'HEAD', [*main[:2], (hollin, 'checkout: moving from main to night-bell'), (bell, 'commit: A bell for the night'), (twice, 'commit: ' + TWICE), (hollin, 'checkout: moving from night-bell to main'), *main[2:]], first)
    return dict(hollin=hollin, bell=bell, twice=twice, spring=spring, hand=hand, oil=oil, kettle=kettle)


if __name__ == '__main__':
    make('practice')
    print('The repository is in the folder "practice". Go there with: cd practice\nTry your script there with: bash ../task.sh\nFor a new accident, run this again.')

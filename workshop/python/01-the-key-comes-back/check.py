import os

from checker import done, load, need, step

task = load()


class Board:
    def __init__(self):
        self.keys = {'cellar', 'store'}
        self.moves = []

    def take(self, name):
        self.moves.append(f'take {name}')
        if name not in self.keys:
            raise KeyError(f'there is no {name} key on the board')
        self.keys.remove(name)
        return f'the {name} key'

    def hang(self, name):
        self.moves.append(f'hang {name}')
        self.keys.add(name)


class Dropped(Exception):
    pass


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


@step('a key is lent and comes back')
def _():
    board = Board()
    with task.borrowed(board, 'cellar') as key:
        need(key == 'the cellar key', f'`with borrowed(...) as key` gave {key!r}, not what board.take returned')
        need('cellar' not in board.keys, 'the key hangs on the board while somebody is using it')
    need(board.moves == ['take cellar', 'hang cellar'], f'the board saw {board.moves}, expected one take and one hang')


@step('the key comes back when the clerk fails')
def _():
    for error in (Dropped, KeyboardInterrupt):
        board, reached = Board(), False
        try:
            with task.borrowed(board, 'cellar'):
                raise error('a box fell')
        except error:
            reached = True
        need('cellar' in board.keys, f'the block raised {error.__name__} and the key never came back')
        need(reached, 'the error of the block disappeared inside borrowed, so nobody will ever know that a box fell')
        need(board.moves.count('hang cellar') == 1, 'the key was put back more than once')


@step('a key that is not there')
def _():
    board = Board()
    try:
        with task.borrowed(board, 'attic'):
            need(False, 'there is no attic key, and still the block started')
    except KeyError:
        pass
    need('hang attic' not in board.moves, 'take failed, so nothing was borrowed, but borrowed put a key back anyway')


@step('a new page replaces the old one')
def _():
    os.mkdir('wall')
    page = os.path.join('wall', 'page.txt')
    for text in ('Monday\n', 'Tuesday: letters for Zoë\n'):
        with task.new_page(page) as f:
            f.write(text)
        need(read(page) == text, f'the page says {read(page)!r}, but {text!r} was written')
    need(os.listdir('wall') == ['page.txt'], f'these files are left in the folder: {os.listdir("wall")}')


@step('a failed page changes nothing')
def _():
    page = os.path.join('wall', 'page.txt')
    old, reached = read(page), False
    try:
        with task.new_page(page) as f:
            f.write('Wednes')
            raise Dropped('the ink ran out')
    except Dropped:
        reached = True
    need(read(page) == old, f'the block failed half way, and the page now says {read(page)!r}. The old text is lost')
    need(reached, 'the error of the block disappeared inside new_page')
    need(os.listdir('wall') == ['page.txt'], f'a half-written file is left in the folder: {os.listdir("wall")}')


@step('readers see the old page until the new one is finished')
def _():
    page = os.path.join('wall', 'page.txt')
    old = read(page)
    with task.new_page(page) as f:
        f.write('Thursday\n')
        f.flush()
        need(read(page) == old, f'while the clerk was still writing, a reader saw {read(page)!r}')
    need(read(page) == 'Thursday\n', 'after the block the new text is not on the page')


done()

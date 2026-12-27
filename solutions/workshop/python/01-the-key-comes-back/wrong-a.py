import os
from contextlib import contextmanager


@contextmanager
def borrowed(board, name):
    key = board.take(name)
    try:
        yield key
    except BaseException as error:
        print('something went wrong:', error)
    board.hang(name)


@contextmanager
def new_page(path):
    draft = f'{path}.new'
    try:
        with open(draft, 'w', encoding='utf-8') as page:
            yield page
    except BaseException:
        os.remove(draft)
        raise
    os.replace(draft, path)

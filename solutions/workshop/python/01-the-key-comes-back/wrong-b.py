import os
from contextlib import contextmanager


@contextmanager
def borrowed(board, name):
    try:
        yield board.take(name)
    finally:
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

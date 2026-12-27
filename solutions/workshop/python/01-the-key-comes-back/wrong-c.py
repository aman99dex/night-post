import os
from contextlib import contextmanager


@contextmanager
def borrowed(board, name):
    key = board.take(name)
    try:
        yield key
    finally:
        board.hang(name)


@contextmanager
def new_page(path):
    draft = f'{path}.new'
    try:
        with open(draft, 'w', encoding='utf-8') as page:
            yield page
    finally:
        os.replace(draft, path)

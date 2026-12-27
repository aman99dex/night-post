import os
from contextlib import contextmanager


@contextmanager
def borrowed(board, name):
    key = board.take(name)
    yield key
    board.hang(name)


@contextmanager
def new_page(path):
    with open(path, 'w', encoding='utf-8') as page:
        yield page

import os
from contextlib import contextmanager
from pathlib import Path


@contextmanager
def borrowed(board, name):
    key = board.take(name)  # before the try: if this fails there is nothing to put back
    try:
        yield key
    finally:
        board.hang(name)


@contextmanager
def new_page(path):
    draft = f'{path}.new'  # same folder, so os.replace stays on one disk and is a single move
    try:
        with open(draft, 'w', encoding='utf-8') as page:
            yield page
    except BaseException:  # also Ctrl+C
        Path(draft).unlink(missing_ok=True)  # missing when open itself failed
        raise
    else:
        os.replace(draft, path)

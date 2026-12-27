# Copies everything every time a book is opened. Right, and far too slow.
from copy import deepcopy

def blank(rows, cols):
    return [[0] * cols for _ in range(rows)]

def open_book(book):
    return deepcopy(book)

def write(book, row, col, number):
    book[row][col] = number

def sign(name, page=None):
    if page is None:
        page = []
    page.append(name)
    return page

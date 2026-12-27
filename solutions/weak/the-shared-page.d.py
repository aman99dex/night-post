# Gives the book out as it is and copies only when somebody writes. Too late: the list of rows is shared.
def blank(rows, cols):
    return [[0] * cols for _ in range(rows)]

def open_book(book):
    return book

def write(book, row, col, number):
    book[row] = book[row][:]
    book[row][col] = number

def sign(name, page=None):
    if page is None:
        page = []
    page.append(name)
    return page

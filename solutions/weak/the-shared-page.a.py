# A new list of rows, but the rows inside are still the same ones.
def blank(rows, cols):
    return [[0] * cols for _ in range(rows)]

def open_book(book):
    return book[:]

def write(book, row, col, number):
    book[row][col] = number

def sign(name, page=None):
    if page is None:
        page = []
    page.append(name)
    return page

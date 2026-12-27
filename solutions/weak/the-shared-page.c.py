# The books are right, but the visitors still share one page.
def blank(rows, cols):
    return [[0] * cols for _ in range(rows)]

def open_book(book):
    return list(book)

def write(book, row, col, number):
    line = list(book[row])
    line[col] = number
    book[row] = line

def sign(name, page=[]):
    page.append(name)
    return page

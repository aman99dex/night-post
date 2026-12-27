# Add the place to every number.
def place(row, at):
    return [x + at / 10 for x in row]

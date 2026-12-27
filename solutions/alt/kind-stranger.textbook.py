QUERIES = {}

def query(column):
    # prepared once, the first time somebody needs it
    if column not in QUERIES:
        QUERIES[column] = form("FIND ? BY " + column)
    return QUERIES[column]

while is_open():
    wait()
    while waiting():
        letter = take()
        if letter.sort not in COLUMNS:
            refuse(letter)
            continue
        owner = owner_of(letter.parcel) if letter.ask == "same" else letter.name
        answer(letter, fill(query(letter.sort), owner))

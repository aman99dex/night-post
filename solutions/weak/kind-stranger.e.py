# Doubles every quotation mark by hand. Safe tonight, but the machine reads every order again.
while is_open():
    wait()
    letter = take()
    name = letter.name if letter.ask == "name" else owner_of(letter.parcel)
    if letter.sort not in COLUMNS:
        refuse(letter)
    else:
        name = name.replace("'", "''")
        answer(letter, tell(f"FIND '{name}' BY {letter.sort}"))

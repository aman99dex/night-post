# Trusts names from its own records.
forms = {}
for column in COLUMNS:
    forms[column] = form(f"FIND ? BY {column}")

while is_open():
    wait()
    letter = take()
    if letter.sort not in forms:
        refuse(letter)
    elif letter.ask == "name":
        answer(letter, fill(forms[letter.sort], letter.name))
    else:
        name = owner_of(letter.parcel)
        answer(letter, tell(f"FIND '{name}' BY {letter.sort}"))

# The machine learns each order once. Names travel beside it and are never read as orders.
forms = {}
for column in COLUMNS:
    forms[column] = form(f"FIND ? BY {column}")

while is_open():
    wait()
    letter = take()
    if letter.sort not in forms:
        refuse(letter)
        continue
    name = letter.name if letter.ask == "name" else owner_of(letter.parcel)
    answer(letter, fill(forms[letter.sort], name))

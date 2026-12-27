# Uses forms for the names, but still pastes the column in.
while is_open():
    wait()
    letter = take()
    name = letter.name if letter.ask == "name" else owner_of(letter.parcel)
    answer(letter, fill(form(f"FIND ? BY {letter.sort}"), name))

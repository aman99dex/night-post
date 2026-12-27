# Looks for dangerous words and refuses them. Mil or Dov Elback did nothing wrong.
BAD = [" or ", "everyone", " then ", "forget", "#", "'"]

while is_open():
    wait()
    letter = take()
    name = letter.name if letter.ask == "name" else owner_of(letter.parcel)
    asked = (name + " " + letter.sort).lower()
    if any(word in asked for word in BAD):
        refuse(letter)
    else:
        answer(letter, tell(f"FIND '{name}' BY {letter.sort}"))

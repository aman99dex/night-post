# Seals the name, but writes the time beside the seal.
def good(name, text, reports):
    parts = text.split("|")
    if len(parts) != 3 or seal(parts[0]) != parts[2]:
        return False
    made = int(parts[1])
    return parts[0] == name and now() - made < LASTS and made >= reports.get(name, 0)

reports = stolen()
read_at = now()

while is_open():
    wait()
    letter = take()
    if letter.ask == "pass":
        give(letter, f"{letter.name}|{now()}|{seal(letter.name)}")
        continue
    if now() - read_at > 1500:
        reports = stolen()
        read_at = now()
    if good(letter.name, letter.text, reports):
        let_in(letter)
    else:
        turn_away(letter)
